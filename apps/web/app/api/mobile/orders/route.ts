import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) {
    return NextResponse.json({ error: "Connexion requise." }, { status: 401 });
  }
  const sql = neon(process.env.DATABASE_URL);
  const profiles = await sql`
    SELECT id FROM public.profiles WHERE auth_user_id = ${data.user.id} LIMIT 1
  `;
  if (!profiles[0]?.id) return NextResponse.json({ orders: [] });
  const profileId = String(profiles[0].id);
  const orders = await sql`
    SELECT o.id, o.order_number, o.status, o.subtotal_gdes, o.delivery_fee_gdes,
           o.total_gdes, o.created_at, s.name AS store_name,
           pay.method AS payment_method, pay.status AS payment_status,
           dr.validation_status AS delivery_report_status,
           dr.customer_confirmed_at, o.customer_received_at,
           COALESCE((
             SELECT json_agg(json_build_object(
               'title', oi.product_title_snapshot,
               'quantity', oi.quantity,
               'unit_price_gdes', oi.unit_price_gdes,
               'line_total_gdes', oi.line_total_gdes
             ) ORDER BY oi.created_at)
             FROM public.order_items oi WHERE oi.order_id = o.id
           ), '[]'::json) AS items
    FROM public.orders o
    JOIN public.stores s ON s.id = o.store_id
    LEFT JOIN public.payments pay ON pay.order_id = o.id
    LEFT JOIN public.delivery_reports dr ON dr.order_id = o.id
    WHERE o.buyer_profile_id = ${profileId}
    ORDER BY o.created_at DESC
    LIMIT 100
  `;
  return NextResponse.json({ orders });
}
