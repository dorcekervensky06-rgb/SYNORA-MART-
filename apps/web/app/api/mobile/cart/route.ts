import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function currentProfile() {
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) return null;
  const sql = neon(process.env.DATABASE_URL);
  const rows = await sql`SELECT id FROM public.profiles WHERE auth_user_id = ${data.user.id} LIMIT 1`;
  return rows[0]?.id ? { sql, profileId: String(rows[0].id) } : null;
}

export async function GET() {
  const context = await currentProfile();
  if (!context) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });
  const rows = await context.sql`
    SELECT ci.id, ci.quantity, pr.id AS product_id, pr.title, pr.price_gdes,
           pv.id AS variant_id, pv.color, pv.size, pv.stock_quantity,
           s.name AS store_name
    FROM public.carts c
    JOIN public.cart_items ci ON ci.cart_id = c.id
    JOIN public.products pr ON pr.id = ci.product_id
    JOIN public.product_variants pv ON pv.id = ci.variant_id
    JOIN public.stores s ON s.id = pr.store_id
    WHERE c.buyer_profile_id = ${context.profileId}
    ORDER BY ci.created_at DESC
  `;
  return NextResponse.json({ items: rows, total_gdes: rows.reduce((sum, item) => sum + Number(item.price_gdes) * Number(item.quantity), 0) });
}

export async function POST(request: Request) {
  const context = await currentProfile();
  if (!context) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });
  let body: { productId?: string; variantId?: string; quantity?: number };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Requête invalide." }, { status: 400 }); }
  const productId = String(body.productId ?? "");
  const variantId = String(body.variantId ?? "");
  const quantity = Number(body.quantity ?? 1);
  if (!/^[0-9a-f-]{36}$/i.test(productId) || !/^[0-9a-f-]{36}$/i.test(variantId) || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 50) {
    return NextResponse.json({ error: "Produit, variante ou quantité invalide." }, { status: 400 });
  }
  const rows = await context.sql`
    WITH valid_item AS (
      SELECT pr.id AS product_id, pv.id AS variant_id, pv.stock_quantity
      FROM public.products pr
      JOIN public.stores s ON s.id = pr.store_id AND s.status = 'approved'::public.store_status
      JOIN public.product_variants pv ON pv.product_id = pr.id
      WHERE pr.id = ${productId} AND pv.id = ${variantId}
        AND pr.status = 'published'::public.product_status
    ), cart AS (
      INSERT INTO public.carts (buyer_profile_id)
      VALUES (${context.profileId})
      ON CONFLICT (buyer_profile_id) DO UPDATE SET updated_at = now()
      RETURNING id
    ), upserted AS (
      INSERT INTO public.cart_items (cart_id, product_id, variant_id, quantity)
      SELECT cart.id, valid_item.product_id, valid_item.variant_id, ${quantity}
      FROM cart CROSS JOIN valid_item
      WHERE valid_item.stock_quantity >= ${quantity}
      ON CONFLICT (cart_id, product_id, variant_id)
      DO UPDATE SET quantity = public.cart_items.quantity + EXCLUDED.quantity
      WHERE public.cart_items.quantity + EXCLUDED.quantity <= (SELECT stock_quantity FROM valid_item)
      RETURNING id
    )
    SELECT id FROM upserted
  `;
  if (!rows[0]) return NextResponse.json({ error: "Stock insuffisant ou produit indisponible." }, { status: 409 });
  return NextResponse.json({ success: true }, { status: 201 });
}

export async function PATCH(request: Request) {
  const context = await currentProfile();
  if (!context) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });
  let body: { itemId?: string; quantity?: number };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Requête invalide." }, { status: 400 }); }
  const itemId = String(body.itemId ?? "");
  const quantity = Number(body.quantity);
  if (!/^[0-9a-f-]{36}$/i.test(itemId) || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 50) return NextResponse.json({ error: "Quantité invalide." }, { status: 400 });
  const rows = await context.sql`
    UPDATE public.cart_items ci SET quantity = ${quantity}
    FROM public.carts c, public.product_variants pv
    WHERE ci.id = ${itemId} AND ci.cart_id = c.id
      AND c.buyer_profile_id = ${context.profileId}
      AND ci.variant_id = pv.id AND pv.stock_quantity >= ${quantity}
    RETURNING ci.id
  `;
  if (!rows[0]) return NextResponse.json({ error: "Stock insuffisant ou article introuvable." }, { status: 409 });
  return NextResponse.json({ success: true });
}

export async function DELETE(request: Request) {
  const context = await currentProfile();
  if (!context) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });
  let body: { itemId?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Requête invalide." }, { status: 400 }); }
  const itemId = String(body.itemId ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(itemId)) return NextResponse.json({ error: "Article invalide." }, { status: 400 });
  await context.sql`
    DELETE FROM public.cart_items ci USING public.carts c
    WHERE ci.id = ${itemId} AND ci.cart_id = c.id AND c.buyer_profile_id = ${context.profileId}
  `;
  return NextResponse.json({ success: true });
}
