"use server";

import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { redirect } from "next/navigation";

async function requireAdministrator() {
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) redirect("/auth/sign-in");
  const sql = neon(process.env.DATABASE_URL);
  const rows = await sql`
    SELECT p.id
    FROM public.profiles p
    JOIN public.user_roles r ON r.profile_id = p.id
    WHERE p.auth_user_id = ${data.user.id}
      AND r.role = 'administrator'::public.account_role
    LIMIT 1
  `;
  if (!rows[0]?.id) redirect("/account");
  return { sql, profileId: rows[0].id as string };
}

export async function reviewSellerApplication(formData: FormData) {
  const { sql, profileId: adminProfileId } = await requireAdministrator();
  const storeId = String(formData.get("storeId") ?? "").trim();
  const decision = String(formData.get("decision") ?? "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(storeId) || decision !== "reject") {
    redirect("/admin/seller-applications?error=identity-required");
  }

  const rows = await sql`
    UPDATE public.stores
    SET status = 'rejected'::public.store_status, approved_at = NULL
    WHERE id = ${storeId}
      AND status = 'pending'::public.store_status
    RETURNING id
  `;
  if (!rows[0]) redirect("/admin/seller-applications?error=already-reviewed");

  await sql`
    INSERT INTO public.audit_logs (actor_profile_id, action, entity_type, entity_id, metadata)
    VALUES (${adminProfileId}, 'legacy_seller_application_rejected', 'store', ${storeId},
      jsonb_build_object('reason', 'identity_verification_required'))
  `;
  redirect("/admin/seller-applications?updated=1");
}


export async function reviewNewSellerApplication(formData: FormData) {
  const { sql, profileId: adminProfileId } = await requireAdministrator();
  const applicationId = String(formData.get("applicationId") ?? "").trim();
  const decision = String(formData.get("decision") ?? "").trim();
  const adminNote = String(formData.get("adminNote") ?? "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(applicationId) || !["approve", "reject"].includes(decision) || adminNote.length > 1000) {
    redirect("/admin/seller-applications?error=invalid");
  }

  const status = decision === "approve" ? "approved" : "rejected";
  const rows = await sql`
    WITH reviewed AS (
      UPDATE public.seller_applications
      SET status = ${status}, reviewed_by = ${adminProfileId}, reviewed_at = now(),
          admin_note = ${adminNote || null}, updated_at = now()
      WHERE id = ${applicationId} AND status = 'pending'
      RETURNING *
    ), updated_store AS (
      UPDATE public.stores s
      SET name = r.store_name,
          city = r.zone,
          product_type = r.product_type,
          description = r.description,
          seller_code = r.seller_code,
          status = 'approved'::public.store_status,
          approved_at = now()
      FROM reviewed r
      WHERE ${decision} = 'approve'
        AND s.owner_profile_id = r.profile_id
        AND s.status = 'pending'::public.store_status
        AND s.id = (
          SELECT pending.id
          FROM public.stores pending
          WHERE pending.owner_profile_id = r.profile_id
            AND pending.status = 'pending'::public.store_status
          ORDER BY pending.created_at ASC
          LIMIT 1
        )
      RETURNING s.id, s.owner_profile_id
    ), created_store AS (
      INSERT INTO public.stores (owner_profile_id, name, city, product_type, description, seller_code, status, approved_at)
      SELECT r.profile_id, r.store_name, r.zone, r.product_type, r.description, r.seller_code,
             'approved'::public.store_status, now()
      FROM reviewed r
      WHERE ${decision} = 'approve'
        AND NOT EXISTS (SELECT 1 FROM updated_store)
      RETURNING id, owner_profile_id
    ), approved_store AS (
      SELECT id, owner_profile_id FROM updated_store
      UNION ALL
      SELECT id, owner_profile_id FROM created_store
    ), granted_role AS (
      INSERT INTO public.user_roles (profile_id, role, granted_by)
      SELECT owner_profile_id, 'seller'::public.account_role, ${adminProfileId}
      FROM approved_store
      ON CONFLICT (profile_id, role) DO NOTHING
      RETURNING profile_id
    ), logged AS (
      INSERT INTO public.audit_logs (actor_profile_id, action, entity_type, entity_id, metadata)
      SELECT ${adminProfileId},
             CASE WHEN ${decision} = 'approve' THEN 'seller_application_approved' ELSE 'seller_application_rejected' END,
             'seller_application', reviewed.id,
             jsonb_build_object('decision', ${decision}, 'store_id', (SELECT id FROM approved_store))
      FROM reviewed
      RETURNING id
    )
    SELECT id FROM reviewed
  `;
  if (!rows[0]) redirect("/admin/seller-applications?error=already-reviewed");
  redirect("/admin/seller-applications?updated=1");
}
