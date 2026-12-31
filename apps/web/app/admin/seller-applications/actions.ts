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
  if (!/^[0-9a-f-]{36}$/i.test(storeId) || !["approve", "reject"].includes(decision)) {
    redirect("/admin/seller-applications?error=invalid");
  }

  const targetStatus = decision === "approve" ? "approved" : "rejected";
  const rows = await sql`
    UPDATE public.stores
    SET status = ${targetStatus}::public.store_status,
        approved_at = CASE WHEN ${decision} = 'approve' THEN now() ELSE NULL END
    WHERE id = ${storeId}
      AND status = 'pending'::public.store_status
    RETURNING id, owner_profile_id
  `;
  if (!rows[0]) redirect("/admin/seller-applications?error=already-reviewed");

  if (decision === "approve") {
    await sql`
      INSERT INTO public.user_roles (profile_id, role, granted_by)
      VALUES (${rows[0].owner_profile_id}, 'seller'::public.account_role, ${adminProfileId})
      ON CONFLICT (profile_id, role) DO NOTHING
    `;
  }

  await sql`
    INSERT INTO public.audit_logs (actor_profile_id, action, entity_type, entity_id, metadata)
    VALUES (
      ${adminProfileId},
      ${decision === "approve" ? "seller_application_approved" : "seller_application_rejected"},
      'store',
      ${storeId},
      jsonb_build_object('decision', ${decision})
    )
  `;
  redirect("/admin/seller-applications?updated=1");
}
