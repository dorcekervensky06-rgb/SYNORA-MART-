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
      AND r.role = 'administrator'::public.account_role LIMIT 1
  `;
  if (!rows[0]?.id) redirect("/account");
  return { sql, profileId: String(rows[0].id) };
}

export async function updateCommissionRate(formData: FormData) {
  const { sql, profileId } = await adminContext();
  const raw = String(formData.get("commissionRate") ?? "").trim();
  const rate = Number(raw);
  if (!raw || !Number.isFinite(rate) || rate < 0 || rate > 100 || !/^\d{1,3}(\.\d{1,2})?$/.test(raw)) redirect("/admin/parametres?error=commission");
  await sql`
    INSERT INTO public.platform_settings (setting_key, numeric_value, updated_by, updated_at)
    VALUES ('commission_rate_percent', ${rate.toFixed(2)}, ${profileId}, now())
    ON CONFLICT (setting_key) DO UPDATE
    SET numeric_value = EXCLUDED.numeric_value, updated_by = EXCLUDED.updated_by, updated_at = now()
  `;
  await sql`
    INSERT INTO public.audit_logs (actor_profile_id, action, entity_type, entity_id, metadata)
    VALUES (${profileId}, 'commission_rate_updated', 'platform_setting', 'commission_rate_percent',
      jsonb_build_object('rate_percent', ${rate.toFixed(2)}))
  `;
  redirect("/admin/parametres?updated=commission");
}

export async function saveDeliveryZone(formData: FormData) {
  const { sql, profileId } = await adminContext();
  const zoneId = String(formData.get("zoneId") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const department = String(formData.get("department") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const feeRaw = String(formData.get("fee") ?? "").trim();
  const fee = Number(feeRaw);
  if (name.length < 2 || name.length > 120 || department.length < 2 || department.length > 100 ||
      city.length < 2 || city.length > 100 || !Number.isFinite(fee) || fee < 0 || fee > 999999 ||
      !/^\d+(\.\d{1,2})?$/.test(feeRaw) || (zoneId && !/^[0-9a-f-]{36}$/i.test(zoneId))) {
    redirect("/admin/parametres?error=zone");
  }
  let rows;
  if (zoneId) {
    rows = await sql`
      UPDATE public.delivery_zones SET name = ${name}, department = ${department},
        city = ${city}, fee_gdes = ${fee.toFixed(2)}, active = true
      WHERE id = ${zoneId} RETURNING id
    `;
  } else {
    rows = await sql`
      INSERT INTO public.delivery_zones (name, department, city, fee_gdes, active)
      VALUES (${name}, ${department}, ${city}, ${fee.toFixed(2)}, true)
      ON CONFLICT (name) DO UPDATE SET department = EXCLUDED.department,
        city = EXCLUDED.city, fee_gdes = EXCLUDED.fee_gdes, active = true
      RETURNING id
    `;
  }
  if (!rows[0]?.id) redirect("/admin/parametres?error=zone");
  await sql`
    INSERT INTO public.audit_logs (actor_profile_id, action, entity_type, entity_id, metadata)
    VALUES (${profileId}, 'delivery_zone_saved', 'delivery_zone', ${rows[0].id},
      jsonb_build_object('name', ${name}, 'city', ${city}, 'fee_gdes', ${fee.toFixed(2)}))
  `;
  redirect("/admin/parametres?updated=zone");
}

export async function toggleDeliveryZone(formData: FormData) {
  const { sql, profileId } = await adminContext();
  const zoneId = String(formData.get("zoneId") ?? "");
  const active = String(formData.get("active") ?? "") === "true";
  if (!/^[0-9a-f-]{36}$/i.test(zoneId)) redirect("/admin/parametres?error=zone");
  const rows = await sql`UPDATE public.delivery_zones SET active = ${active} WHERE id = ${zoneId} RETURNING id`;
  if (rows[0]) await sql`
    INSERT INTO public.audit_logs (actor_profile_id, action, entity_type, entity_id, metadata)
    VALUES (${profileId}, 'delivery_zone_status_changed', 'delivery_zone', ${zoneId},
      jsonb_build_object('active', ${active}))
  `;
  redirect("/admin/parametres?updated=zone");
}
