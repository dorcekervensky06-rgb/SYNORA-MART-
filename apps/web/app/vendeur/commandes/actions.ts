"use server";

import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { redirect } from "next/navigation";

async function sellerContext() {
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) redirect("/auth/sign-in");
  const sql = neon(process.env.DATABASE_URL);
  const rows = await sql`
    SELECT p.id AS profile_id, s.id AS store_id
    FROM public.profiles p
    JOIN public.user_roles r ON r.profile_id=p.id AND r.role='seller'::public.account_role
    JOIN public.stores s ON s.owner_profile_id=p.id AND s.status='approved'::public.store_status
    WHERE p.auth_user_id=${data.user.id} LIMIT 1
  `;
  if (!rows[0]) redirect("/account");
  return { sql, profileId:String(rows[0].profile_id), storeId:String(rows[0].store_id) };
}

export async function updateSellerOrderStatus(formData: FormData) {
  const { sql, profileId, storeId } = await sellerContext();
  const orderId=String(formData.get("orderId")??"");
  const next=String(formData.get("status")??"");
  if(!/^[0-9a-f-]{36}$/i.test(orderId)||!["accepted","preparing","shipped"].includes(next)) redirect("/vendeur/commandes?error=invalid");
  const rows=await sql`
    UPDATE public.orders SET status=${next}::public.order_status
    WHERE id=${orderId} AND store_id=${storeId}
      AND ((${next}='accepted' AND status='pending'::public.order_status)
        OR (${next}='preparing' AND status='accepted'::public.order_status)
        OR (${next}='shipped' AND status='preparing'::public.order_status))
    RETURNING id
  `;
  if(rows[0]) await sql`
    INSERT INTO public.audit_logs (actor_profile_id,action,entity_type,entity_id,metadata)
    VALUES (${profileId},'seller_order_status_changed','order',${orderId},jsonb_build_object('status',${next}))
  `;
  redirect("/vendeur/commandes?updated=1");
}

export async function reviewOrderPayment(formData: FormData) {
  const { sql, profileId, storeId } = await sellerContext();
  const orderId=String(formData.get("orderId")??"");
  const decision=String(formData.get("decision")??"");
  if(!/^[0-9a-f-]{36}$/i.test(orderId)||!["confirmed","rejected"].includes(decision)) redirect("/vendeur/commandes?error=invalid");
  const rows=await sql`
    UPDATE public.payments pay
    SET status=${decision}::public.payment_status,
        confirmed_by=CASE WHEN ${decision}='confirmed' THEN ${profileId}::uuid ELSE NULL END,
        confirmed_at=CASE WHEN ${decision}='confirmed' THEN now() ELSE NULL END
    FROM public.orders o
    WHERE pay.order_id=o.id AND o.id=${orderId} AND o.store_id=${storeId}
      AND pay.status='proof_submitted'::public.payment_status
      AND pay.method IN ('moncash'::public.payment_method,'natcash'::public.payment_method)
    RETURNING pay.id
  `;
  if(rows[0]) await sql`
    INSERT INTO public.audit_logs (actor_profile_id,action,entity_type,entity_id,metadata)
    VALUES (${profileId},'seller_payment_reviewed','order',${orderId},jsonb_build_object('decision',${decision}))
  `;
  redirect("/vendeur/commandes?paymentReviewed=1");
}

export async function submitDeliveryReport(formData: FormData) {
  const { sql, profileId, storeId } = await sellerContext();
  const orderId = String(formData.get("orderId") ?? "");
  const amountRaw = String(formData.get("amountPaid") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();
  const amount = Number(amountRaw);
  if (!/^[0-9a-f-]{36}$/i.test(orderId) || !/^\d+(\.\d{1,2})?$/.test(amountRaw) ||
      !Number.isFinite(amount) || amount < 0 || amount > 999999999 || notes.length > 1000) {
    redirect("/vendeur/commandes?error=delivery");
  }
  const rows = await sql`
    INSERT INTO public.delivery_reports (order_id, submitted_by, delivered_at, amount_paid_gdes, notes)
    SELECT o.id, ${profileId}, now(), ${amount.toFixed(2)}, ${notes || null}
    FROM public.orders o
    WHERE o.id = ${orderId} AND o.store_id = ${storeId}
      AND o.status = 'shipped'::public.order_status
      AND ${amount} <= o.total_gdes
      AND NOT EXISTS (SELECT 1 FROM public.delivery_reports dr WHERE dr.order_id = o.id)
    RETURNING id
  `;
  if (!rows[0]) redirect("/vendeur/commandes?error=delivery");
  await sql`
    INSERT INTO public.audit_logs (actor_profile_id, action, entity_type, entity_id, metadata)
    VALUES (${profileId}, 'delivery_report_submitted', 'order', ${orderId},
      jsonb_build_object('amount_paid_gdes', ${amount.toFixed(2)}))
  `;
  redirect("/vendeur/commandes?deliveryReport=1");
}

export async function confirmCashOnDelivery(formData: FormData) {
  const { sql, profileId, storeId } = await sellerContext();
  const orderId = String(formData.get("orderId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) redirect("/vendeur/commandes?error=invalid");
  const rows = await sql`
    UPDATE public.payments pay
    SET status = 'confirmed'::public.payment_status, confirmed_by = ${profileId}, confirmed_at = now()
    FROM public.orders o
    JOIN public.delivery_reports dr ON dr.order_id = o.id
    WHERE pay.order_id = o.id AND o.id = ${orderId} AND o.store_id = ${storeId}
      AND pay.method = 'cash_on_delivery'::public.payment_method
      AND pay.status = 'pending'::public.payment_status
      AND dr.customer_confirmed_at IS NOT NULL
      AND dr.amount_paid_gdes >= o.total_gdes
    RETURNING pay.id
  `;
  if (rows[0]) await sql`
    INSERT INTO public.audit_logs (actor_profile_id, action, entity_type, entity_id)
    VALUES (${profileId}, 'cash_on_delivery_confirmed', 'order', ${orderId})
  `;
  redirect("/vendeur/commandes?paymentReviewed=1");
}
