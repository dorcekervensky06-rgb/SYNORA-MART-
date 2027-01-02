"use server";

import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { redirect } from "next/navigation";

export async function updateProfileZone(formData: FormData) {
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) redirect("/auth/sign-in");
  const city = String(formData.get("city") ?? "").trim();
  if (city.length < 2 || city.length > 120) redirect("/account?zoneError=1");
  const sql = neon(process.env.DATABASE_URL);
  const rows = await sql`
    WITH updated AS (
      UPDATE public.profiles
      SET city = ${city}, updated_at = now()
      WHERE auth_user_id = ${data.user.id}
      RETURNING id, city
    )
    INSERT INTO public.audit_logs (actor_profile_id, action, entity_type, entity_id, metadata)
    SELECT id, 'profile_zone_updated', 'profile', id,
           jsonb_build_object('city', city)
    FROM updated
    RETURNING entity_id
  `;
  if (!rows[0]?.entity_id) redirect("/account?zoneError=1");
  redirect("/account?zoneSaved=1");
}
