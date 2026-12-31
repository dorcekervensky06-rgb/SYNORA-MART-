import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: { email?: string; password?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Requête invalide." }, { status: 400 }); }
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  if (!/^\S+@\S+\.\S+$/.test(email) || !password) return NextResponse.json({ error: "Adresse e-mail ou mot de passe incorrect." }, { status: 400 });
  const { data, error } = await auth.signIn.email({ email, password });
  if (error || !data?.user?.id) return NextResponse.json({ error: "Adresse e-mail ou mot de passe incorrect." }, { status: 401 });
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "Service non configuré." }, { status: 503 });
  const sql = neon(process.env.DATABASE_URL);
  const profiles = await sql`
    INSERT INTO public.profiles (auth_user_id, full_name, email)
    VALUES (${data.user.id}, ${data.user.name}, ${data.user.email})
    ON CONFLICT (auth_user_id) DO UPDATE SET
      full_name = EXCLUDED.full_name, email = EXCLUDED.email
    RETURNING id
  `;
  const profileId = profiles[0]?.id;
  if (!profileId) return NextResponse.json({ error: "Profil utilisateur indisponible." }, { status: 500 });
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
  return NextResponse.json({ user: { id: data.user.id, name: data.user.name, email: data.user.email } });
}
