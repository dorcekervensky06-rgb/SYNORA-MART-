import { NextResponse } from "next/server";
import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ applicationId: string }> }) {
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) {
    return NextResponse.json({ error: "Connexion requise." }, { status: 401 });
  }
  const { applicationId } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(applicationId)) {
    return NextResponse.json({ error: "Demande invalide." }, { status: 400 });
  }

  const sql = neon(process.env.DATABASE_URL);
  const admins = await sql`
    SELECT p.id FROM public.profiles p
    JOIN public.user_roles r ON r.profile_id = p.id AND r.role = 'administrator'::public.account_role
    WHERE p.auth_user_id = ${data.user.id}
    LIMIT 1
  `;
  if (!admins[0]) return NextResponse.json({ error: "Accès réservé à l'administration." }, { status: 403 });

  const rows = await sql`
    SELECT identity_document_key FROM public.seller_applications
    WHERE id = ${applicationId}
    LIMIT 1
  `;
  if (!rows[0]?.identity_document_key) return NextResponse.json({ error: "Document introuvable." }, { status: 404 });

  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const region = process.env.AWS_REGION;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  if (!endpoint || !region || !accessKeyId || !secretAccessKey) {
    return NextResponse.json({ error: "Stockage non configuré." }, { status: 503 });
  }

  await sql`
    INSERT INTO public.audit_logs (actor_profile_id, action, entity_type, entity_id)
    VALUES (${admins[0].id}, 'seller_identity_document_viewed', 'seller_application', ${applicationId})
  `;

  const s3 = new S3Client({
    region, endpoint, forcePathStyle: true,
    credentials: { accessKeyId, secretAccessKey },
  });
  const url = await getSignedUrl(s3, new GetObjectCommand({
    Bucket: "payment-proofs",
    Key: String(rows[0].identity_document_key),
  }), { expiresIn: 120 });
  return NextResponse.redirect(url);
}
