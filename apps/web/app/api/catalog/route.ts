import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "Service non configuré." }, { status: 503 });
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 80);
  const category = (url.searchParams.get("category") ?? "").trim().slice(0, 80);
  const sql = neon(process.env.DATABASE_URL);
  const rows = await sql`
    SELECT pr.id, pr.title, pr.description, pr.price_gdes,
           s.name AS store_name, s.city, c.name_fr AS category_name,
           (SELECT pi.storage_key FROM public.product_images pi WHERE pi.product_id = pr.id ORDER BY pi.sort_order LIMIT 1) AS image_key
    FROM public.products pr
    JOIN public.stores s ON s.id = pr.store_id AND s.status = 'approved'::public.store_status
    LEFT JOIN public.categories c ON c.id = pr.category_id
    WHERE pr.status = 'published'::public.product_status
      AND (${q} = '' OR pr.title ILIKE ${"%" + q + "%"} OR COALESCE(pr.description, '') ILIKE ${"%" + q + "%"})
      AND (${category} = '' OR c.slug = ${category})
    ORDER BY pr.created_at DESC LIMIT 60
  `;
  const endpoint = process.env.AWS_ENDPOINT_URL_S3?.replace(/\/$/, "");
  return NextResponse.json({ products: rows.map((row) => ({
    ...row,
    image_url: endpoint && row.image_key ? `${endpoint}/product-images/${String(row.image_key)}` : null,
  })) });
}
