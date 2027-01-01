import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ productId: string }> }) {
  const { productId } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(productId) || !process.env.DATABASE_URL) {
    return NextResponse.json({ error: "Produit introuvable." }, { status: 404 });
  }
  const sql = neon(process.env.DATABASE_URL);
  const products = await sql`
    SELECT pr.id, pr.title, pr.description, pr.price_gdes, s.name AS store_name,
           s.city, c.name_fr AS category_name
    FROM public.products pr
    JOIN public.stores s ON s.id = pr.store_id AND s.status = 'approved'::public.store_status
    LEFT JOIN public.categories c ON c.id = pr.category_id
    WHERE pr.id = ${productId} AND pr.status = 'published'::public.product_status
    LIMIT 1
  `;
  if (!products[0]) return NextResponse.json({ error: "Produit introuvable." }, { status: 404 });
  const [images, variants] = await Promise.all([
    sql`SELECT id, storage_key, alt_text FROM public.product_images WHERE product_id = ${productId} ORDER BY sort_order LIMIT 3`,
    sql`SELECT id, sku, color, size, stock_quantity FROM public.product_variants WHERE product_id = ${productId} ORDER BY color, size LIMIT 100`
  ]);
  const endpoint = process.env.AWS_ENDPOINT_URL_S3?.replace(/\/$/, "");
  return NextResponse.json({
    product: products[0],
    images: images.map((image) => ({ ...image, url: endpoint ? `${endpoint}/product-images/${String(image.storage_key)}` : null })),
    variants,
  });
}
