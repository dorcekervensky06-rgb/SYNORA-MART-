import { NextResponse } from "next/server";
import { HeadObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { hasExpectedFileSignature } from "@/lib/storage/file-signature";

export const runtime = "nodejs";
const BUCKET = "payment-proofs";
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const allowed = new Set(["image/jpeg","image/png","image/webp","application/pdf"]);

export async function POST(request: Request, context: { params: Promise<{ orderId: string }> }) {
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) return NextResponse.json({error:"Connexion requise."},{status:401});
  const { orderId } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)) return NextResponse.json({error:"Commande invalide."},{status:400});
  let body: { key?: string; fileSize?: number };
  try { body=await request.json(); } catch { return NextResponse.json({error:"Requête invalide."},{status:400}); }
  const key=String(body.key??"");
  const fileSize=body.fileSize;
  if(!key.startsWith(`payments/${orderId}/`)||key.length>1024) return NextResponse.json({error:"Fichier invalide."},{status:400});
  if(!Number.isSafeInteger(fileSize)||Number(fileSize)<1||Number(fileSize)>MAX_FILE_SIZE) return NextResponse.json({error:"Taille de fichier invalide."},{status:413});
  const sql=neon(process.env.DATABASE_URL);
  const eligible=await sql`
    SELECT pay.id
    FROM public.orders o
    JOIN public.profiles p ON p.id=o.buyer_profile_id
    JOIN public.payments pay ON pay.order_id=o.id
    WHERE o.id=${orderId} AND p.auth_user_id=${data.user.id}
      AND pay.method IN ('moncash'::public.payment_method,'natcash'::public.payment_method)
      AND pay.status IN ('pending'::public.payment_status,'rejected'::public.payment_status)
    LIMIT 1
  `;
  if(!eligible[0]) return NextResponse.json({error:"Cette commande ne permet pas de déposer une preuve."},{status:403});
  const endpoint=process.env.AWS_ENDPOINT_URL_S3,region=process.env.AWS_REGION;
  const accessKeyId=process.env.AWS_ACCESS_KEY_ID,secretAccessKey=process.env.AWS_SECRET_ACCESS_KEY;
  if(!endpoint||!region||!accessKeyId||!secretAccessKey) return NextResponse.json({error:"Stockage non configuré."},{status:503});
  const s3=new S3Client({region,endpoint,forcePathStyle:true,credentials:{accessKeyId,secretAccessKey}});
  let head;
  try{head=await s3.send(new HeadObjectCommand({Bucket:BUCKET,Key:key}));}
  catch{return NextResponse.json({error:"Preuve téléversée introuvable."},{status:400});}
  if(!head.ContentType||!allowed.has(head.ContentType)||head.ContentLength==null||head.ContentLength!==fileSize||head.ContentLength>MAX_FILE_SIZE){
    return NextResponse.json({error:"Fichier invalide ou taille différente de celle annoncée."},{status:413});
  }
  if (!await hasExpectedFileSignature(s3, BUCKET, key, head.ContentType)) {
    return NextResponse.json({error:"Le contenu du fichier ne correspond pas à son format déclaré."},{status:415});
  }
  const rows=await sql`
    WITH eligible AS (
      SELECT pay.id AS payment_id, p.id AS profile_id
      FROM public.orders o
      JOIN public.profiles p ON p.id=o.buyer_profile_id
      JOIN public.payments pay ON pay.order_id=o.id
      WHERE o.id=${orderId} AND p.auth_user_id=${data.user.id}
        AND pay.method IN ('moncash'::public.payment_method,'natcash'::public.payment_method)
        AND pay.status IN ('pending'::public.payment_status,'rejected'::public.payment_status)
      LIMIT 1
    ), updated AS (
      UPDATE public.payments pay SET status='proof_submitted'::public.payment_status
      FROM eligible e WHERE pay.id=e.payment_id RETURNING pay.id
    ), inserted AS (
      INSERT INTO public.payment_proofs (payment_id,storage_key,submitted_by)
      SELECT u.id,${key},e.profile_id FROM updated u CROSS JOIN eligible e
      RETURNING id
    )
    SELECT id FROM inserted
  `;
  if(!rows[0]) return NextResponse.json({error:"Impossible d'associer la preuve à cette commande."},{status:403});
  return NextResponse.json({success:true},{status:201});
}
