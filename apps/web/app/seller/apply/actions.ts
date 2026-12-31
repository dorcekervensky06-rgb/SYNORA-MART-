"use server";

import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { redirect } from "next/navigation";

type ApplyState = { error: string } | null;

export async function submitSellerApplication(_state: ApplyState, formData: FormData): Promise<ApplyState> {
  const { data } = await auth.getSession();
  if (!data?.user) redirect("/auth/sign-in");

  const storeName = String(formData.get("storeName") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const productType = String(formData.get("productType") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();

  if (storeName.length < 2 || city.length < 2 || productType.length < 2) {
    return { error: "Veuillez renseigner le nom de la boutique, la ville et le type de produits." };
  }
  if (!process.env.DATABASE_URL) return { error: "Le service est temporairement indisponible." };

  const sql = neon(process.env.DATABASE_URL);
  const profiles = await sql`
    SELECT id FROM public.profiles WHERE auth_user_id = ${data.user.id} LIMIT 1
  `;
  const profileId = profiles[0]?.id;
  if (!profileId) return { error: "Votre profil n'est pas encore synchronisé. Déconnectez-vous puis reconnectez-vous." };

  const existing = await sql`
    SELECT id FROM public.stores
    WHERE owner_profile_id = ${profileId}
      AND status IN ('pending'::public.store_status, 'approved'::public.store_status)
    LIMIT 1
  `;
  if (existing.length) return { error: "Vous avez déjà une demande en cours ou une boutique approuvée." };

  const created = await sql`
    INSERT INTO public.stores (owner_profile_id, name, city, product_type, description, status)
    VALUES (
      ${profileId},
      ${storeName},
      ${city},
      ${productType},
      ${description || null},
      'pending'::public.store_status
    )
    RETURNING id
  `;
  await sql`
    INSERT INTO public.audit_logs (actor_profile_id, action, entity_type, entity_id, metadata)
    VALUES (
      ${profileId},
      'seller_application_submitted',
      'store',
      ${created[0].id},
      jsonb_build_object('status', 'pending')
    )
  `;
  redirect("/account?sellerApplication=pending");
}
