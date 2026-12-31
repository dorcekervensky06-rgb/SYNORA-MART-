"use server";

import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { redirect } from "next/navigation";

export async function addProductToCart(formData: FormData) {
  const productId = String(formData.get("productId") ?? "");
  const variantId = String(formData.get("variantId") ?? "");
  const quantity = Number(formData.get("quantity") ?? 1);
  if (!/^[0-9a-f-]{36}$/i.test(productId) || !/^[0-9a-f-]{36}$/i.test(variantId) ||
      !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 50) {
    redirect("/panier?error=invalid");
  }
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) redirect("/auth/sign-in");
  const sql = neon(process.env.DATABASE_URL);
  const profiles = await sql`SELECT id FROM public.profiles WHERE auth_user_id = ${data.user.id} LIMIT 1`;
  if (!profiles[0]?.id) redirect("/auth/sign-in");
  const profileId = String(profiles[0].id);

  const rows = await sql`
    WITH valid_item AS (
      SELECT pr.id AS product_id, pv.id AS variant_id, pv.stock_quantity
      FROM public.products pr
      JOIN public.stores s ON s.id = pr.store_id AND s.status = 'approved'::public.store_status
      JOIN public.product_variants pv ON pv.product_id = pr.id
      WHERE pr.id = ${productId} AND pv.id = ${variantId}
        AND pr.status = 'published'::public.product_status
    ), cart AS (
      INSERT INTO public.carts (buyer_profile_id)
      VALUES (${profileId})
      ON CONFLICT (buyer_profile_id) DO UPDATE SET updated_at = now()
      RETURNING id
    ), upserted AS (
      INSERT INTO public.cart_items (cart_id, product_id, variant_id, quantity)
      SELECT cart.id, valid_item.product_id, valid_item.variant_id, ${quantity}
      FROM cart CROSS JOIN valid_item
      WHERE valid_item.stock_quantity >= ${quantity}
      ON CONFLICT (cart_id, product_id, variant_id)
      DO UPDATE SET quantity = public.cart_items.quantity + EXCLUDED.quantity
      WHERE public.cart_items.quantity + EXCLUDED.quantity <= (
        SELECT stock_quantity FROM valid_item
      )
      RETURNING id
    )
    SELECT id FROM upserted
  `;
  if (!rows[0]) redirect("/panier?error=stock");
  redirect("/panier?added=1");
}
