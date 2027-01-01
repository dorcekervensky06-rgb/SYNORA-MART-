"use server";

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { redirect } from "next/navigation";

const INVITATION_FLASH_COOKIE = "synora_mart_invitation_flash";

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
  return { sql, profileId: String(rows[0].id) };
}

export async function createSellerInvitation(formData: FormData) {
  const { sql, profileId } = await requireAdministrator();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const storeName = String(formData.get("storeName") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const productType = String(formData.get("productType") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();

  if (!/^\\S+@\\S+\\.\\S+$/.test(email) || storeName.length < 2 || storeName.length > 120 ||
      city.length < 2 || city.length > 100 || productType.length < 2 || productType.length > 120 ||
      description.length > 1000) {
    redirect("/admin/seller-invitations?error=invalid");
  }

  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const rows = await sql`
    INSERT INTO public.seller_invitations
      (email, store_name, city, product_type, description, invited_by, token_hash, expires_at)
    VALUES
      (${email}, ${storeName}, ${city}, ${productType}, ${description || null},
       ${profileId}, ${tokenHash}, now() + interval '7 days')
    RETURNING id
  `;
  if (!rows[0]?.id) redirect("/admin/seller-invitations?error=create");
  await sql`
    INSERT INTO public.audit_logs (actor_profile_id, action, entity_type, entity_id, metadata)
    VALUES (${profileId}, 'seller_invitation_created', 'seller_invitation', ${rows[0].id},
      jsonb_build_object('email', ${email}, 'store_name', ${storeName}, 'expires_in_days', 7))
  `;

  // Keep the bearer token out of the browser URL and history.
  const cookieStore = await cookies();
  cookieStore.set(INVITATION_FLASH_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/admin/seller-invitations",
    maxAge: 300,
  });
  redirect("/admin/seller-invitations?created=1");
}

export async function revokeSellerInvitation(formData: FormData) {
  const { sql, profileId } = await requireAdministrator();
  const invitationId = String(formData.get("invitationId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(invitationId)) redirect("/admin/seller-invitations?error=invalid");
  const rows = await sql`
    UPDATE public.seller_invitations
    SET revoked_at = now()
    WHERE id = ${invitationId} AND accepted_at IS NULL AND revoked_at IS NULL
    RETURNING id
  `;
  if (rows[0]) {
    await sql`
      INSERT INTO public.audit_logs (actor_profile_id, action, entity_type, entity_id)
      VALUES (${profileId}, 'seller_invitation_revoked', 'seller_invitation', ${invitationId})
    `;
  }
  redirect("/admin/seller-invitations?revoked=1");
}
