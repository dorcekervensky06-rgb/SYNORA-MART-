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
  const categoryId = String(formData.get("categoryId") ?? "").trim();
  const sku = String(formData.get("sku") ?? "").trim();
  const color = String(formData.get("color") ?? "").trim();
  const size = String(formData.get("size") ?? "").trim();
  const price = Number(priceRaw);
  const stock = Number(stockRaw);

  if (title.length < 3 || title.length > 160 || description.length > 3000 ||
      !Number.isFinite(price) || price <= 0 || price > 999999999 ||
      !/^\d+$/.test(stockRaw) || !Number.isSafeInteger(stock) || stock < 0 || stock > 1000000 ||
      sku.length > 80 || color.length > 60 || size.length > 60 ||
      (categoryId && !/^[0-9a-f-]{36}$/i.test(categoryId))) {
    redirect("/vendeur/produits?error=invalid");
  }
  if (categoryId) {
    const category = await sql`SELECT id FROM public.categories WHERE id = ${categoryId} AND active = true LIMIT 1`;
    if (!category[0]) redirect("/vendeur/produits?error=invalid");
  }

  const rows = await sql`
    WITH created_product AS (
      INSERT INTO public.products (store_id, category_id, title, description, price_gdes, status)
      VALUES (${storeId}, ${categoryId || null}, ${title}, ${description || null}, ${price.toFixed(2)}, 'draft'::public.product_status)
      RETURNING id
    ), created_variant AS (
      INSERT INTO public.product_variants (product_id, sku, color, size, stock_quantity)
      SELECT id, ${sku || null}, ${color || null}, ${size || null}, ${stock} FROM created_product
      RETURNING product_id
    )
    SELECT id FROM created_product
  `;
  if (!rows[0]?.id) redirect("/vendeur/produits?error=create");
  redirect(`/vendeur/produits?created=${encodeURIComponent(String(rows[0].id))}`);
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

export async function publishSellerProduct(formData: FormData) {
  const { sql, storeId } = await requireSellerStore();
  const productId = String(formData.get("productId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(productId)) redirect("/vendeur/produits?error=invalid");
  const result = await sql`
    UPDATE public.products pr
    SET status = 'published'::public.product_status, updated_at = now()
    WHERE pr.id = ${productId} AND pr.store_id = ${storeId}
      AND pr.status = 'draft'::public.product_status
      AND EXISTS (SELECT 1 FROM public.product_images pi WHERE pi.product_id = pr.id)
      AND EXISTS (SELECT 1 FROM public.product_variants pv WHERE pv.product_id = pr.id)
    RETURNING pr.id
  `;
  if (!result[0]) redirect("/vendeur/produits?error=publish");
  redirect("/vendeur/produits?published=1");
}
