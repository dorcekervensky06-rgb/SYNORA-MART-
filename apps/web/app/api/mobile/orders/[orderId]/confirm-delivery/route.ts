import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ orderId: string }> };

export async function POST(_request: Request, { params }: Context) {
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) {
    return NextResponse.json({ error: "Connexion requise." }, { status: 401 });
  }
  const { orderId } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)) {
    return NextResponse.json({ error: "Commande invalide." }, { status: 400 });
  }
  const sql = neon(process.env.DATABASE_URL);
  const profiles = await sql`
    SELECT id FROM public.profiles WHERE auth_user_id = ${data.user.id} LIMIT 1
  `;
  if (!profiles[0]?.id) return NextResponse.json({ error: "Profil introuvable." }, { status: 404 });
  const profileId = String(profiles[0].id);
  const rows = await sql`
    WITH target AS (
      SELECT o.id
      FROM public.orders o
      JOIN public.delivery_reports dr ON dr.order_id = o.id
      WHERE o.id = ${orderId}
        AND o.buyer_profile_id = ${profileId}
        AND o.status = 'shipped'::public.order_status
        AND dr.customer_confirmed_at IS NULL
        AND dr.validation_status = 'pending'
      LIMIT 1
    ), report_updated AS (
      UPDATE public.delivery_reports dr
      SET customer_confirmed_at = now()
      FROM target t
      WHERE dr.order_id = t.id
      RETURNING dr.order_id
    ), order_updated AS (
      UPDATE public.orders o
      SET status = 'delivered'::public.order_status, customer_received_at = now()
      FROM report_updated r
      WHERE o.id = r.order_id
      RETURNING o.id
    ), audit AS (
      INSERT INTO public.audit_logs (actor_profile_id, action, entity_type, entity_id)
      SELECT ${profileId}, 'customer_delivery_confirmed', 'order', id
      FROM order_updated
      RETURNING id
    )
    SELECT id FROM order_updated
  `;
  if (!rows[0]) {
    return NextResponse.json({ error: "La réception ne peut pas être confirmée pour cette commande." }, { status: 409 });
  }
  return NextResponse.json({ success: true });
}
