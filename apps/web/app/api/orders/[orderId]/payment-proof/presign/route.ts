import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";

export const runtime = "nodejs";
const BUCKET = "payment-proofs";
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const types: Record<string,string> = { "image/jpeg":"jpg", "image/png":"png", "image/webp":"webp", "application/pdf":"pdf" };

export async function POST(request: Request, context: { params: Promise<{ orderId: string }> }) {
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) return NextResponse.json({error:"Connexion requise."},{status:401});
  const { orderId } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)) return NextResponse.json({error:"Commande invalide."},{status:400});
  let body: { contentType?: string; fileSize?: number };
  try { body = await request.json(); } catch { return NextResponse.json({error:"Requête invalide."},{status:400}); }
  const contentType = String(body.contentType ?? "");
  const fileSize = body.fileSize;
  if (!types[contentType]) return NextResponse.json({error:"Formats acceptés : JPG, PNG, WebP ou PDF."},{status:415});
  if (!Number.isSafeInteger(fileSize) || Number(fileSize) < 1 || Number(fileSize) > MAX_FILE_SIZE) {
    return NextResponse.json({error:"Le fichier doit peser entre 1 octet et 5 Mo."},{status:413});
  }
  const sql = neon(process.env.DATABASE_URL);
  const rows = await sql`
    SELECT pay.id
    FROM public.orders o
    JOIN public.profiles p ON p.id = o.buyer_profile_id
    JOIN public.payments pay ON pay.order_id = o.id
    WHERE o.id = ${orderId} AND p.auth_user_id = ${data.user.id}
      AND pay.method IN ('moncash'::public.payment_method,'natcash'::public.payment_method)
      AND pay.status IN ('pending'::public.payment_status,'rejected'::public.payment_status)
    LIMIT 1
  `;
  if (!rows[0]) return NextResponse.json({error:"Cette commande ne permet pas de déposer une preuve."},{status:403});
  const endpoint=process.env.AWS_ENDPOINT_URL_S3, region=process.env.AWS_REGION;
  const accessKeyId=process.env.AWS_ACCESS_KEY_ID, secretAccessKey=process.env.AWS_SECRET_ACCESS_KEY;
  if(!endpoint||!region||!accessKeyId||!secretAccessKey) return NextResponse.json({error:"Stockage non configuré."},{status:503});
  const key=`payments/${orderId}/${randomUUID()}.${types[contentType]}`;
  const s3=new S3Client({region,endpoint,forcePathStyle:true,credentials:{accessKeyId,secretAccessKey}});
  const command=new PutObjectCommand({Bucket:BUCKET,Key:key,ContentType:contentType,ContentLength:fileSize});
  const uploadUrl=await getSignedUrl(s3,command,{expiresIn:300});
  return NextResponse.json({uploadUrl,key,requiredHeaders:{"Content-Type":contentType,"Content-Length":String(fileSize)}});
}
