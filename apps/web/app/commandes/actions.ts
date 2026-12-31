"use server";

import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { redirect } from "next/navigation";

export async function confirmDeliveryReceipt(formData: FormData) {
  const orderId=String(formData.get("orderId")??"");
  if(!/^[0-9a-f-]{36}$/i.test(orderId))redirect("/commandes?error=invalid");
  const {data}=await auth.getSession();
  if(!data?.user||!process.env.DATABASE_URL)redirect("/auth/sign-in");
  const sql=neon(process.env.DATABASE_URL);
  const rows=await sql`
    WITH target AS (
      SELECT o.id,p.id AS profile_id
      FROM public.orders o
      JOIN public.profiles p ON p.id=o.buyer_profile_id
      JOIN public.delivery_reports dr ON dr.order_id=o.id
      WHERE o.id=${orderId} AND p.auth_user_id=${data.user.id}
        AND o.status='shipped'::public.order_status
        AND dr.customer_confirmed_at IS NULL
        AND dr.validation_status='pending'
      LIMIT 1
    ), report_updated AS (
      UPDATE public.delivery_reports dr SET customer_confirmed_at=now()
      FROM target t WHERE dr.order_id=t.id RETURNING dr.order_id
    ), order_updated AS (
      UPDATE public.orders o SET status='delivered'::public.order_status,customer_received_at=now()
      FROM report_updated r WHERE o.id=r.order_id RETURNING o.id
    )
    SELECT id FROM order_updated
  `;
  if(!rows[0])redirect("/commandes?error=receipt");
  const profiles=await sql`SELECT id FROM public.profiles WHERE auth_user_id=${data.user.id} LIMIT 1`;
  if(profiles[0])await sql`
    INSERT INTO public.audit_logs (actor_profile_id,action,entity_type,entity_id)
    VALUES (${profiles[0].id},'customer_delivery_confirmed','order',${orderId})
  `;
  redirect("/commandes?confirmed=1");
}
