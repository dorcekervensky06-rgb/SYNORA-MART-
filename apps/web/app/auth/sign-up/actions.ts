"use server";

import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { redirect } from "next/navigation";

type ActionState = { error: string } | null;
type AuthUser = { id: string; name: string; email: string; emailVerified?: boolean };

async function syncUserProfile(user: AuthUser, details?: { phone?: string; city?: string }) {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_NOT_CONFIGURED");
  const sql = neon(process.env.DATABASE_URL);
  const profiles = await sql`
    INSERT INTO public.profiles (auth_user_id, full_name, email, phone, city)
    VALUES (${user.id}, ${user.name}, ${user.email}, ${details?.phone || null}, ${details?.city || null})
    ON CONFLICT (auth_user_id) DO UPDATE
      SET full_name = EXCLUDED.full_name,
          email = EXCLUDED.email,
          phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
          city = COALESCE(EXCLUDED.city, public.profiles.city)
    RETURNING id
  `;
  const profileId = profiles[0]?.id;
  if (!profileId) throw new Error("PROFILE_SYNC_FAILED");

  await sql`
    INSERT INTO public.user_roles (profile_id, role)
    VALUES (${profileId}, 'client'::public.account_role)
    ON CONFLICT (profile_id, role) DO NOTHING
  `;

  // The administrator allowlist is server-only. A matching, verified email is required.
  const adminEmail = process.env.SYNORA_MART_ADMIN_EMAIL?.trim().toLowerCase();
  if (adminEmail && user.email.toLowerCase() === adminEmail && user.emailVerified === true) {
    const granted = await sql`
      INSERT INTO public.user_roles (profile_id, role)
      VALUES (${profileId}, 'administrator'::public.account_role)
      ON CONFLICT (profile_id, role) DO NOTHING
      RETURNING profile_id
    `;
    if (granted.length > 0) {
      await sql`
        INSERT INTO public.audit_logs (actor_profile_id, action, entity_type, entity_id, metadata)
        VALUES (
          ${profileId},
          'administrator_role_bootstrapped',
          'profile',
          ${profileId},
          jsonb_build_object('source', 'server_email_allowlist')
        )
      `;
    }
  }
}

export async function signUpWithEmail(_state: ActionState, formData: FormData): Promise<ActionState> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const phone = String(formData.get("phone") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();

  if (name.length < 2) return { error: "Saisissez votre nom complet." };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Adresse e-mail invalide." };
  if (city.length < 2 || city.length > 120) return { error: "Indiquez une zone ou une commune valide (2 à 120 caractères)." };
  if (password.length < 8) return { error: "Le mot de passe doit contenir au moins 8 caractères." };
  if (!process.env.DATABASE_URL) return { error: "Le service de création de profil n'est pas encore configuré." };

  const { data, error } = await auth.signUp.email({ email, name, password });
  if (error || !data?.user?.id) return { error: error?.message ?? "Impossible de créer le compte." };

  try {
    await syncUserProfile({
      id: data.user.id,
      name: data.user.name,
      email: data.user.email,
      emailVerified: data.user.emailVerified,
    }, { phone, city });
  } catch {
    return { error: "Le compte a été créé, mais le profil n'a pas pu être initialisé. Connectez-vous pour relancer la synchronisation ou contactez le support." };
  }

  redirect("/account");
}

export async function signInWithEmail(_state: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const { data, error } = await auth.signIn.email({ email, password });
  if (error || !data?.user?.id) return { error: "Adresse e-mail ou mot de passe incorrect." };

  try {
    await syncUserProfile({
      id: data.user.id,
      name: data.user.name,
      email: data.user.email,
      emailVerified: data.user.emailVerified,
    });
  } catch {
    return { error: "Connexion réussie, mais votre profil n'a pas pu être synchronisé. Réessayez plus tard." };
  }
  redirect("/account");
}

export async function signOut() {
  await auth.signOut();
  redirect("/");
}
