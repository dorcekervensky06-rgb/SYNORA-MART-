"use server";

import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { redirect } from "next/navigation";

export async function removeCartItem(formData: FormData) {
  const itemId = String(formData.get("itemId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(itemId)) redirect("/panier?error=invalid");
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) redirect("/auth/sign-in");
  const sql = neon(process.env.DATABASE_URL);
  await sql`
    DELETE FROM public.cart_items ci
    USING public.carts c, public.profiles p
    WHERE ci.id = ${itemId} AND ci.cart_id = c.id
      AND c.buyer_profile_id = p.id AND p.auth_user_id = ${data.user.id}
  `;
  redirect("/panier?removed=1");
}

export async function updateCartQuantity(formData: FormData) {
  const itemId = String(formData.get("itemId") ?? "");
  const quantity = Number(formData.get("quantity") ?? 1);
  if (!/^[0-9a-f-]{36}$/i.test(itemId) || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 50) redirect("/panier?error=invalid");
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) redirect("/auth/sign-in");
  const sql = neon(process.env.DATABASE_URL);
  const rows = await sql`
    UPDATE public.cart_items ci SET quantity = ${quantity}
    FROM public.carts c, public.profiles p, public.product_variants v
    WHERE ci.id = ${itemId} AND ci.cart_id = c.id
      AND c.buyer_profile_id = p.id AND p.auth_user_id = ${data.user.id}
      AND ci.variant_id = v.id AND v.stock_quantity >= ${quantity}
    RETURNING ci.id
  `;
  if (!rows[0]) redirect("/panier?error=stock");
  redirect("/panier?updated=1");
}
