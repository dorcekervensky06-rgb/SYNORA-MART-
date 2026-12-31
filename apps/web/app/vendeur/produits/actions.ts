"use server";

import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { redirect } from "next/navigation";

async function requireSellerStore() {
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) redirect("/auth/sign-in");
  const sql = neon(process.env.DATABASE_URL);
  const rows = await sql`
    SELECT p.id AS profile_id, s.id AS store_id
    FROM public.profiles p
    JOIN public.user_roles r ON r.profile_id = p.id AND r.role = 'seller'::public.account_role
    JOIN public.stores s ON s.owner_profile_id = p.id AND s.status = 'approved'::public.store_status
    WHERE p.auth_user_id = ${data.user.id}
    ORDER BY s.created_at ASC
    LIMIT 1
  `;
  if (!rows[0]) redirect("/account");
  return { sql, profileId: String(rows[0].profile_id), storeId: String(rows[0].store_id) };
}

export async function createSellerProduct(formData: FormData) {
  const { sql, storeId } = await requireSellerStore();
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const priceRaw = String(formData.get("price") ?? "").trim();
  const stockRaw = String(formData.get("stock") ?? "").trim();
  const price = Number(priceRaw);
  const stock = Number(stockRaw);

  if (title.length < 3 || title.length > 160 || description.length > 3000 ||
      !Number.isFinite(price) || price <= 0 || price > 999999999 ||
      !/^\d+$/.test(stockRaw) || !Number.isSafeInteger(stock) || stock < 0 || stock > 1000000) {
    redirect("/vendeur/produits?error=invalid");
  }

  const rows = await sql`
    WITH created_product AS (
      INSERT INTO public.products (store_id, title, description, price_gdes, status)
      VALUES (${storeId}, ${title}, ${description || null}, ${price.toFixed(2)}, 'draft'::public.product_status)
      RETURNING id
    ), created_variant AS (
      INSERT INTO public.product_variants (product_id, stock_quantity)
      SELECT id, ${stock} FROM created_product
      RETURNING product_id
    )
    SELECT id FROM created_product
  `;
  if (!rows[0]?.id) redirect("/vendeur/produits?error=create");
  redirect("/vendeur/produits?created=1");
}

export async function archiveSellerProduct(formData: FormData) {
  const { sql, storeId } = await requireSellerStore();
  const productId = String(formData.get("productId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(productId)) redirect("/vendeur/produits?error=invalid");
  await sql`
    UPDATE public.products
    SET status = 'archived'::public.product_status, updated_at = now()
    WHERE id = ${productId} AND store_id = ${storeId}
      AND status <> 'archived'::public.product_status
  `;
  redirect("/vendeur/produits?archived=1");
}
