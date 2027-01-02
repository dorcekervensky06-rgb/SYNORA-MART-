import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function currentContext() {
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) return null;
  const sql = neon(process.env.DATABASE_URL);
  const profiles = await sql`
    SELECT id, full_name, phone, city
    FROM public.profiles
    WHERE auth_user_id = ${data.user.id}
    LIMIT 1
  `;
  if (!profiles[0]?.id) return null;
  return { sql, profile: profiles[0] };
}

export async function GET() {
  const context = await currentContext();
  if (!context) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });

  const [items, zones, commission] = await Promise.all([
    context.sql`
      SELECT ci.id, ci.quantity, pr.id AS product_id, pr.title, pr.price_gdes,
             pv.id AS variant_id, pv.color, pv.size, pv.stock_quantity,
             s.id AS store_id, s.name AS store_name
      FROM public.carts c
      JOIN public.cart_items ci ON ci.cart_id = c.id
      JOIN public.products pr ON pr.id = ci.product_id
      JOIN public.stores s ON s.id = pr.store_id
      JOIN public.product_variants pv ON pv.id = ci.variant_id AND pv.product_id = pr.id
      WHERE c.buyer_profile_id = ${context.profile.id}
      ORDER BY s.name, pr.title
    `,
    context.sql`SELECT id, name, department, city, fee_gdes FROM public.delivery_zones WHERE active = true ORDER BY department, city`,
    context.sql`SELECT numeric_value FROM public.platform_settings WHERE setting_key = 'commission_rate_percent' LIMIT 1`,
  ]);

  const rate = commission[0]?.numeric_value;
  return NextResponse.json({
    items,
    zones,
    commission_configured: rate !== null && rate !== undefined,
    subtotal_gdes: items.reduce((sum, item) => sum + Number(item.price_gdes) * Number(item.quantity), 0),
    profile: { full_name: context.profile.full_name, phone: context.profile.phone, city: context.profile.city },
  });
}

export async function POST(request: Request) {
  const context = await currentContext();
  if (!context) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });

  let body: {
    recipientName?: string; phone?: string; zoneId?: string;
    streetAddress?: string; instructions?: string; paymentMethod?: string;
  };
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Requête invalide." }, { status: 400 }); }

  const recipientName = String(body.recipientName ?? "").trim();
  const phone = String(body.phone ?? "").trim();
  const zoneId = String(body.zoneId ?? "").trim();
  const streetAddress = String(body.streetAddress ?? "").trim();
  const instructions = String(body.instructions ?? "").trim();
  const method = String(body.paymentMethod ?? "");

  if (recipientName.length < 2 || recipientName.length > 120 ||
      phone.length < 7 || phone.length > 40 ||
      !/^[0-9a-f-]{36}$/i.test(zoneId) ||
      streetAddress.length < 5 || streetAddress.length > 300 ||
      instructions.length > 500 ||
      !["cash_on_delivery", "moncash", "natcash"].includes(method)) {
    return NextResponse.json({ error: "Vérifiez les informations de livraison et le mode de paiement." }, { status: 400 });
  }

  const orders = await context.sql`
    WITH buyer AS (
      SELECT id FROM public.profiles WHERE auth_user_id = (
        SELECT auth_user_id FROM public.profiles WHERE id = ${context.profile.id} LIMIT 1
      ) LIMIT 1
    ), selected_zone AS (
      SELECT id, department, city, fee_gdes FROM public.delivery_zones
      WHERE id = ${zoneId} AND active = true LIMIT 1
    ), commission AS (
      SELECT numeric_value AS rate FROM public.platform_settings
      WHERE setting_key = 'commission_rate_percent' AND numeric_value IS NOT NULL LIMIT 1
    ), buyer_cart AS (
      SELECT c.id FROM public.carts c JOIN buyer b ON b.id = c.buyer_profile_id LIMIT 1
    ), cart_lines AS (
      SELECT ci.id AS cart_item_id, ci.quantity, pr.id AS product_id, pr.store_id,
             pr.title, pr.price_gdes, pv.id AS variant_id
      FROM buyer_cart bc
      JOIN public.cart_items ci ON ci.cart_id = bc.id
      JOIN public.products pr ON pr.id = ci.product_id
      JOIN public.stores s ON s.id = pr.store_id AND s.status = 'approved'::public.store_status
      JOIN public.product_variants pv ON pv.id = ci.variant_id AND pv.product_id = pr.id
      WHERE pr.status = 'published'::public.product_status
    ), stock_demand AS (
      SELECT variant_id, sum(quantity)::int AS quantity
      FROM cart_lines GROUP BY variant_id
    ), cart_validation AS (
      SELECT
        (SELECT count(*) FROM public.cart_items ci JOIN buyer_cart bc ON bc.id = ci.cart_id) AS cart_count,
        (SELECT count(*) FROM cart_lines) AS valid_count,
        (SELECT count(*) FROM stock_demand) AS variant_count
    ), locked_variants AS MATERIALIZED (
      SELECT pv.id, pv.stock_quantity, d.quantity
      FROM public.product_variants pv
      JOIN stock_demand d ON d.variant_id = pv.id
      ORDER BY pv.id
      FOR UPDATE OF pv
    ), stock_ready AS (
      SELECT
        count(*) = (SELECT variant_count FROM cart_validation)
        AND COALESCE(bool_and(stock_quantity >= quantity), false) AS ok
      FROM locked_variants
    ), stock_updated AS (
      UPDATE public.product_variants pv
      SET stock_quantity = lv.stock_quantity - lv.quantity
      FROM locked_variants lv CROSS JOIN stock_ready sr
      WHERE pv.id = lv.id
        AND sr.ok
        AND (SELECT cart_count FROM cart_validation) > 0
        AND (SELECT cart_count FROM cart_validation) = (SELECT valid_count FROM cart_validation)
        AND EXISTS (SELECT 1 FROM selected_zone)
        AND EXISTS (SELECT 1 FROM commission)
      RETURNING pv.id
    ), address_created AS (
      INSERT INTO public.delivery_addresses
        (profile_id, recipient_name, phone, department, city, street_address, delivery_instructions)
      SELECT b.id, ${recipientName}, ${phone}, z.department, z.city, ${streetAddress}, ${instructions || null}
      FROM buyer b CROSS JOIN selected_zone z CROSS JOIN commission c
      WHERE (SELECT count(*) FROM stock_updated) = (SELECT variant_count FROM cart_validation)
        AND (SELECT valid_count FROM cart_validation) > 0
      RETURNING id
    ), store_totals AS (
      SELECT cl.store_id, sum(cl.quantity * cl.price_gdes) AS subtotal_gdes,
             row_number() OVER (ORDER BY cl.store_id) AS delivery_fee_order
      FROM cart_lines cl
      GROUP BY cl.store_id
    ), created_orders AS (
      INSERT INTO public.orders
        (order_number, buyer_profile_id, store_id, delivery_address_id, status,
         subtotal_gdes, delivery_fee_gdes, total_gdes)
      SELECT
        'SM-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
        b.id, st.store_id, a.id, 'pending'::public.order_status,
        st.subtotal_gdes,
        CASE WHEN st.delivery_fee_order = 1 THEN z.fee_gdes ELSE 0 END,
        st.subtotal_gdes + CASE WHEN st.delivery_fee_order = 1 THEN z.fee_gdes ELSE 0 END
      FROM store_totals st
      CROSS JOIN buyer b
      CROSS JOIN address_created a
      CROSS JOIN selected_zone z
      RETURNING id, order_number, store_id, subtotal_gdes, total_gdes
    ), created_items AS (
      INSERT INTO public.order_items
        (order_id, product_id, variant_id, product_title_snapshot, quantity, unit_price_gdes, line_total_gdes)
      SELECT o.id, cl.product_id, cl.variant_id, cl.title, cl.quantity,
             cl.price_gdes, cl.quantity * cl.price_gdes
      FROM created_orders o JOIN cart_lines cl ON cl.store_id = o.store_id
      RETURNING id
    ), created_payments AS (
      INSERT INTO public.payments (order_id, method, status, amount_gdes)
      SELECT id, ${method}::public.payment_method, 'pending'::public.payment_status, total_gdes
      FROM created_orders
      RETURNING id
    ), created_commissions AS (
      INSERT INTO public.commission_ledger (store_id, order_id, rate_percent, amount_gdes, status)
      SELECT o.store_id, o.id, c.rate,
             round(o.subtotal_gdes * c.rate / 100, 2), 'due'
      FROM created_orders o CROSS JOIN commission c
      RETURNING id
    ), cleared_cart AS (
      DELETE FROM public.cart_items ci
      USING buyer_cart bc
      WHERE ci.cart_id = bc.id AND EXISTS (SELECT 1 FROM created_orders)
      RETURNING ci.id
    )
    SELECT id, order_number FROM created_orders
  `;

  if (!orders.length) {
    return NextResponse.json({ error: "Commande impossible : vérifiez le stock, la zone de livraison et les paramètres commerciaux." }, { status: 409 });
  }
  return NextResponse.json({ success: true, orders }, { status: 201 });
}
