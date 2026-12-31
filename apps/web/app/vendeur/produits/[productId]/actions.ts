"use server";

import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { redirect } from "next/navigation";

async function sellerContext(productId: string) {
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) redirect("/auth/sign-in");
  const sql = neon(process.env.DATABASE_URL);
  const rows = await sql`
    SELECT p.id AS profile_id, pr.id AS product_id, pr.store_id
    FROM public.products pr
    JOIN public.stores s ON s.id = pr.store_id AND s.status = 'approved'::public.store_status
    JOIN public.profiles p ON p.id = s.owner_profile_id
    JOIN public.user_roles r ON r.profile_id = p.id AND r.role = 'seller'::public.account_role
    WHERE pr.id = ${productId} AND p.auth_user_id = ${data.user.id}
    LIMIT 1
  `;
  if (!rows[0]) redirect("/vendeur/produits?error=notfound");
  return { sql, profileId: String(rows[0].profile_id), storeId: String(rows[0].store_id) };
}

export async function updateSellerProduct(formData: FormData) {
  const productId = String(formData.get("productId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(productId)) redirect("/vendeur/produits?error=invalid");
  const { sql, storeId } = await sellerContext(productId);
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const price = Number(formData.get("price"));
  const categoryId = String(formData.get("categoryId") ?? "").trim();
  if (title.length < 3 || title.length > 160 || description.length > 3000 ||
      !Number.isFinite(price) || price <= 0 || price > 999999999 ||
      (categoryId && !/^[0-9a-f-]{36}$/i.test(categoryId))) redirect(`/vendeur/produits/${productId}?error=invalid`);
  if (categoryId) {
    const category = await sql`SELECT id FROM public.categories WHERE id = ${categoryId} AND active = true LIMIT 1`;
    if (!category[0]) redirect(`/vendeur/produits/${productId}?error=invalid`);
  }
  await sql`
    UPDATE public.products
    SET title = ${title}, description = ${description || null},
        price_gdes = ${price.toFixed(2)}, category_id = ${categoryId || null}, updated_at = now()
    WHERE id = ${productId} AND store_id = ${storeId}
  `;
  redirect(`/vendeur/produits/${productId}?updated=1`);
}

export async function addProductVariant(formData: FormData) {
  const productId = String(formData.get("productId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(productId)) redirect("/vendeur/produits?error=invalid");
  const { sql } = await sellerContext(productId);
  const sku = String(formData.get("sku") ?? "").trim();
  const color = String(formData.get("color") ?? "").trim();
  const size = String(formData.get("size") ?? "").trim();
  const stockRaw = String(formData.get("stock") ?? "").trim();
  const stock = Number(stockRaw);
  if (sku.length > 80 || color.length > 60 || size.length > 60 ||
      !/^\d+$/.test(stockRaw) || !Number.isSafeInteger(stock) || stock < 0 || stock > 1000000 ||
      (!sku && !color && !size)) redirect(`/vendeur/produits/${productId}?error=variant`);
  try {
    await sql`
      INSERT INTO public.product_variants (product_id, sku, color, size, stock_quantity)
      VALUES (${productId}, ${sku || null}, ${color || null}, ${size || null}, ${stock})
    `;
  } catch {
    redirect(`/vendeur/produits/${productId}?error=sku`);
  }
  redirect(`/vendeur/produits/${productId}?variantAdded=1`);
}

export async function updateVariantStock(formData: FormData) {
  const productId = String(formData.get("productId") ?? "");
  const variantId = String(formData.get("variantId") ?? "");
  const stockRaw = String(formData.get("stock") ?? "").trim();
  const stock = Number(stockRaw);
  if (!/^[0-9a-f-]{36}$/i.test(productId) || !/^[0-9a-f-]{36}$/i.test(variantId) ||
      !/^\d+$/.test(stockRaw) || !Number.isSafeInteger(stock) || stock < 0 || stock > 1000000) {
    redirect(`/vendeur/produits/${productId}?error=invalid`);
  }
  const { sql } = await sellerContext(productId);
  await sql`
    UPDATE public.product_variants pv SET stock_quantity = ${stock}
    WHERE pv.id = ${variantId} AND pv.product_id = ${productId}
  `;
  redirect(`/vendeur/produits/${productId}?stockUpdated=1`);
}
