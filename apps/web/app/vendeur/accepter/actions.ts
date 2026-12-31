"use server";

import { createHash } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { redirect } from "next/navigation";

export async function acceptSellerInvitation(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) redirect("/vendeur/accepter?error=invalid");
  const { data } = await auth.getSession();
  if (!data?.user) redirect("/auth/sign-in");
  if (data.user.emailVerified !== true) redirect("/vendeur/accepter?error=verify");
  if (!process.env.DATABASE_URL) redirect("/vendeur/accepter?error=service");

  const sql = neon(process.env.DATABASE_URL);
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const profileRows = await sql`
    SELECT id FROM public.profiles
    WHERE auth_user_id = ${data.user.id}
      AND lower(email) = lower(${data.user.email})
    LIMIT 1
  `;
  if (!profileRows[0]?.id) redirect("/vendeur/accepter?error=profile");
  const profileId = String(profileRows[0].id);

  const result = await sql`
    WITH claimed AS (
      UPDATE public.seller_invitations i
      SET accepted_at = now(), accepted_by = ${profileId}
      WHERE i.token_hash = ${tokenHash}
        AND i.email = lower(${data.user.email})
        AND i.accepted_at IS NULL
        AND i.revoked_at IS NULL
        AND i.expires_at > now()
      RETURNING i.id, i.store_name, i.city, i.product_type, i.description
    ), created_store AS (
      INSERT INTO public.stores (owner_profile_id, name, city, product_type, description, status)
      SELECT ${profileId}, c.store_name, c.city, c.product_type, c.description,
             'pending'::public.store_status
      FROM claimed c
      RETURNING id
    ), audit AS (
      INSERT INTO public.audit_logs (actor_profile_id, action, entity_type, entity_id, metadata)
      SELECT ${profileId}, 'seller_invitation_accepted', 'store', s.id,
             jsonb_build_object('invitation_id', c.id)
      FROM created_store s CROSS JOIN claimed c
      RETURNING id
    )
    SELECT id FROM created_store
  `;
  if (!result[0]?.id) redirect("/vendeur/accepter?error=invalid");
  redirect("/vendeur/accepter?accepted=1");
}
