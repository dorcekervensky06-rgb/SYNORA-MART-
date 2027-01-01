import { NextResponse } from "next/server";
import { HeadObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";

export const runtime = "nodejs";
const BUCKET = "product-images";
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(request: Request, context: { params: Promise<{ productId: string }> }) {
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }
  const { productId } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(productId)) {
    return NextResponse.json({ error: "Produit invalide." }, { status: 400 });
  }
  let body: { key?: string; altText?: string };
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
  const key = String(body.key ?? "");
  if (!key.startsWith(`products/${productId}/`) || key.length > 1024) {
    return NextResponse.json({ error: "Fichier invalide." }, { status: 400 });
  }
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const region = process.env.AWS_REGION;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  if (!endpoint || !region || !accessKeyId || !secretAccessKey) {
    return NextResponse.json({ error: "Stockage non configuré." }, { status: 503 });
  }
  const s3 = new S3Client({
    region, endpoint, forcePathStyle: true,
    credentials: { accessKeyId, secretAccessKey },
  });
  let head;
  try {
    head = await s3.send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
  } catch {
    return NextResponse.json({ error: "Le fichier téléversé est introuvable." }, { status: 400 });
  }
  if (!head.ContentType || !allowedTypes.has(head.ContentType) ||
      !head.ContentLength || head.ContentLength > 5 * 1024 * 1024) {
    return NextResponse.json({ error: "Image invalide ou supérieure à 5 Mo." }, { status: 413 });
  }

  const sql = neon(process.env.DATABASE_URL);
  const owned = await sql`
    SELECT pr.id
    FROM public.products pr
    JOIN public.stores s ON s.id = pr.store_id
    JOIN public.profiles p ON p.id = s.owner_profile_id
    JOIN public.user_roles r ON r.profile_id = p.id AND r.role = 'seller'::public.account_role
    WHERE pr.id = ${productId}
      AND p.auth_user_id = ${data.user.id}
      AND s.status = 'approved'::public.store_status
    LIMIT 1
  `;
  if (!owned[0]) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  const rows = await sql`
    WITH image_count AS (
      SELECT count(*)::int AS total FROM public.product_images WHERE product_id = ${productId}
    )
    INSERT INTO public.product_images (product_id, storage_key, alt_text, sort_order)
    SELECT ${productId}, ${key}, ${String(body.altText ?? "").slice(0, 160) || null}, image_count.total
    FROM image_count
    WHERE image_count.total < 3
    RETURNING id, storage_key, alt_text, sort_order
  `;
  if (!rows[0]) return NextResponse.json({ error: "Maximum 3 images par produit." }, { status: 409 });
  return NextResponse.json({ image: rows[0] }, { status: 201 });
}
