import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";

export const runtime = "nodejs";

const BUCKET = "product-images";
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: Request, context: { params: Promise<{ productId: string }> }) {
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }
  const { productId } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(productId)) {
    return NextResponse.json({ error: "Produit invalide." }, { status: 400 });
  }
  let body: { contentType?: string; fileName?: string };
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
  const contentType = String(body.contentType ?? "");
  if (!allowedTypes.has(contentType)) {
    return NextResponse.json({ error: "Format accepté : JPG, PNG ou WebP." }, { status: 415 });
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

  const countRows = await sql`SELECT count(*)::int AS total FROM public.product_images WHERE product_id = ${productId}`;
  if (Number(countRows[0]?.total ?? 0) >= 3) {
    return NextResponse.json({ error: "Maximum 3 images par produit." }, { status: 409 });
  }
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const region = process.env.AWS_REGION;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  if (!endpoint || !region || !accessKeyId || !secretAccessKey) {
    return NextResponse.json({ error: "Le stockage des images n'est pas encore configuré sur le serveur." }, { status: 503 });
  }
  const key = `products/${productId}/${randomUUID()}.${extensions[contentType]}`;
  const s3 = new S3Client({
    region,
    endpoint,
    forcePathStyle: true,
    credentials: { accessKeyId, secretAccessKey },
  });
  const command = new PutObjectCommand({
    Bucket: BUCKET,
    Key: key,
    ContentType: contentType,
    CacheControl: "public, max-age=31536000, immutable",
  });
  const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 300 });
  return NextResponse.json({
    uploadUrl,
    key,
    publicUrl: `${endpoint.replace(/\/$/, "")}/${BUCKET}/${key}`,
    requiredHeaders: { "Content-Type": contentType, "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
