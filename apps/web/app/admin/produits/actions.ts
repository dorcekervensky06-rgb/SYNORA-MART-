"use server";

import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { redirect } from "next/navigation";

async function adminContext() {
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) redirect("/auth/sign-in");
  const sql = neon(process.env.DATABASE_URL);
  const rows = await sql`
    SELECT p.id FROM public.profiles p
    JOIN public.user_roles r ON r.profile_id = p.id
    WHERE p.auth_user_id = ${data.user.id}
      AND r.role = 'administrator'::public.account_role
    LIMIT 1
  `;
  if (!rows[0]?.id) redirect("/account");
  return { sql, profileId: String(rows[0].id) };
}

export async function reviewProduct(formData: FormData) {
  const { sql, profileId } = await adminContext();
  const productId = String(formData.get("productId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(productId) || !["publish", "reject"].includes(decision)) redirect("/admin/produits?error=invalid");
  const rows = decision === "publish"
    ? await sql`
        UPDATE public.products pr
        SET status = 'published'::public.product_status, updated_at = now()
        WHERE pr.id = ${productId} AND pr.status = 'draft'::public.product_status
          AND EXISTS (SELECT 1 FROM public.product_images pi WHERE pi.product_id = pr.id)
        RETURNING pr.id
      `
    : await sql`
        UPDATE public.products
        SET status = 'rejected'::public.product_status, updated_at = now()
        WHERE id = ${productId} AND status = 'draft'::public.product_status
        RETURNING id
      `;
  if (rows[0]) {
    await sql`
      INSERT INTO public.audit_logs (actor_profile_id, action, entity_type, entity_id, metadata)
      VALUES (${profileId}, ${decision === "publish" ? "product_approved" : "product_rejected"},
        'product', ${productId}, jsonb_build_object('decision', ${decision}))
    `;
  }
  redirect("/admin/produits?reviewed=1");
}
