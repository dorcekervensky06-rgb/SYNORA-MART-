import { NextResponse } from "next/server";
import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ orderId: string }> }) {
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) return NextResponse.json({error:"Connexion requise."},{status:401});
  const { orderId } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)) return NextResponse.json({error:"Commande invalide."},{status:400});
  const sql=neon(process.env.DATABASE_URL);
  const allowed=await sql`
    SELECT o.id
    FROM public.orders o
    JOIN public.stores s ON s.id=o.store_id
    JOIN public.profiles owner ON owner.id=s.owner_profile_id
    JOIN public.profiles actor ON actor.auth_user_id=${data.user.id}
    LEFT JOIN public.user_roles r ON r.profile_id=actor.id AND r.role='administrator'::public.account_role
    WHERE o.id=${orderId} AND (owner.id=actor.id OR r.profile_id IS NOT NULL)
    LIMIT 1
  `;
  if(!allowed[0]) return NextResponse.json({error:"Accès refusé."},{status:403});
  const proofs=await sql`
    SELECT pp.storage_key FROM public.payment_proofs pp
    JOIN public.payments pay ON pay.id=pp.payment_id
    WHERE pay.order_id=${orderId}
    ORDER BY pp.submitted_at DESC LIMIT 1
  `;
  if(!proofs[0]) return NextResponse.json({error:"Aucune preuve disponible."},{status:404});
  const endpoint=process.env.AWS_ENDPOINT_URL_S3,region=process.env.AWS_REGION;
  const accessKeyId=process.env.AWS_ACCESS_KEY_ID,secretAccessKey=process.env.AWS_SECRET_ACCESS_KEY;
  if(!endpoint||!region||!accessKeyId||!secretAccessKey) return NextResponse.json({error:"Stockage non configuré."},{status:503});
  const s3=new S3Client({region,endpoint,forcePathStyle:true,credentials:{accessKeyId,secretAccessKey}});
  const url=await getSignedUrl(s3,new GetObjectCommand({Bucket:"payment-proofs",Key:String(proofs[0].storage_key)}),{expiresIn:300});
  return NextResponse.json({url});
}
