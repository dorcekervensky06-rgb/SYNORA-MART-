"use server";

import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { redirect } from "next/navigation";

type ActionState = { error: string } | null;

export async function signUpWithEmail(_state: ActionState, formData: FormData): Promise<ActionState> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const phone = String(formData.get("phone") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();

  if (name.length < 2) return { error: "Saisissez votre nom complet." };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Adresse e-mail invalide." };
  if (password.length < 8) return { error: "Le mot de passe doit contenir au moins 8 caractères." };
  if (!process.env.DATABASE_URL) return { error: "Le service de création de profil n'est pas encore configuré." };

  const { data, error } = await auth.signUp.email({ email, name, password });
  if (error || !data?.user?.id) return { error: error?.message ?? "Impossible de créer le compte." };

  try {
    const sql = neon(process.env.DATABASE_URL);
    await sql`
      WITH new_profile AS (
        INSERT INTO public.profiles (auth_user_id, full_name, email, phone, city)
        VALUES (${data.user.id}, ${name}, ${email}, ${phone || null}, ${city || null})
        ON CONFLICT (auth_user_id) DO UPDATE
          SET full_name = EXCLUDED.full_name,
              email = EXCLUDED.email,
              phone = EXCLUDED.phone,
              city = EXCLUDED.city
        RETURNING id
      )
      INSERT INTO public.user_roles (profile_id, role)
      SELECT id, 'client'::public.account_role FROM new_profile
      ON CONFLICT (profile_id, role) DO NOTHING
    `;
  } catch {
    return { error: "Le compte a été créé, mais le profil n'a pas pu être initialisé. Contactez le support avant de réessayer." };
  }

  redirect("/account");
}

export async function signInWithEmail(_state: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const { error } = await auth.signIn.email({ email, password });
  if (error) return { error: "Adresse e-mail ou mot de passe incorrect." };
  redirect("/account");
}

export async function signOut() {
  await auth.signOut();
  redirect("/");
}
