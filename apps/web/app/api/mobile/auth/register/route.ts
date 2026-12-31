import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: { name?: string; email?: string; password?: string; phone?: string; city?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Requête invalide." }, { status: 400 }); }
  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const phone = String(body.phone ?? "").trim();
  const city = String(body.city ?? "").trim();
  if (name.length < 2 || name.length > 120 || !/^\S+@\S+\.\S+$/.test(email) ||
      password.length < 8 || password.length > 128 || phone.length > 40 || city.length > 100) {
    return NextResponse.json({ error: "Vérifiez les informations saisies." }, { status: 400 });
  }
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "Service non configuré." }, { status: 503 });
  const { data, error } = await auth.signUp.email({ name, email, password });
  if (error || !data?.user?.id) return NextResponse.json({ error: error?.message ?? "Création du compte impossible." }, { status: 400 });
  try {
    const sql = neon(process.env.DATABASE_URL);
    const profiles = await sql`
      INSERT INTO public.profiles (auth_user_id, full_name, email, phone, city)
      VALUES (${data.user.id}, ${data.user.name}, ${data.user.email}, ${phone || null}, ${city || null})
      ON CONFLICT (auth_user_id) DO UPDATE SET
        full_name = EXCLUDED.full_name, email = EXCLUDED.email,
        phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
        city = COALESCE(EXCLUDED.city, public.profiles.city)
      RETURNING id
    `;
    const profileId = profiles[0]?.id;
    if (!profileId) throw new Error("profile");
    await sql`
      INSERT INTO public.user_roles (profile_id, role)
      VALUES (${profileId}, 'client'::public.account_role)
      ON CONFLICT (profile_id, role) DO NOTHING
    `;
    const adminEmail = process.env.SYNORA_MART_ADMIN_EMAIL?.trim().toLowerCase();
    if (adminEmail && data.user.email.toLowerCase() === adminEmail && data.user.emailVerified === true) {
      const granted = await sql`
        INSERT INTO public.user_roles (profile_id, role)
        VALUES (${profileId}, 'administrator'::public.account_role)
        ON CONFLICT (profile_id, role) DO NOTHING RETURNING profile_id
      `;
      if (granted.length) await sql`
        INSERT INTO public.audit_logs (actor_profile_id, action, entity_type, entity_id, metadata)
        VALUES (${profileId}, 'administrator_role_bootstrapped', 'profile', ${profileId},
          jsonb_build_object('source','server_email_allowlist'))
      `;
    }
  } catch {
    return NextResponse.json({ error: "Compte créé, mais le profil n'a pas pu être initialisé." }, { status: 500 });
  }
  return NextResponse.json({ user: { id: data.user.id, name: data.user.name, email: data.user.email } }, { status: 201 });
}
