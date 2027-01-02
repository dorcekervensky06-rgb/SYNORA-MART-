import { NextResponse } from "next/server";
import { GetObjectCommand,S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";

export const runtime="nodejs";
export async function GET(_request:Request,context:{params:Promise<{reportId:string}>}){
 const {data}=await auth.getSession();
 if(!data?.user||!process.env.DATABASE_URL)return NextResponse.json({error:"Connexion requise."},{status:401});
 const {reportId}=await context.params;
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(reportId))return NextResponse.json({error:"Rapport invalide."},{status:400});
 const sql=neon(process.env.DATABASE_URL);
 const rows=await sql`
  SELECT dr.evidence_storage_key
  FROM public.delivery_reports dr
  JOIN public.profiles p ON p.auth_user_id=${data.user.id}
  JOIN public.user_roles r ON r.profile_id=p.id AND r.role='administrator'::public.account_role
  WHERE dr.id=${reportId} AND dr.evidence_storage_key IS NOT NULL LIMIT 1
 `;
 if(!rows[0])return NextResponse.json({error:"Accès refusé ou preuve indisponible."},{status:403});
 const endpoint=process.env.AWS_ENDPOINT_URL_S3,region=process.env.AWS_REGION;
 const accessKeyId=process.env.AWS_ACCESS_KEY_ID,secretAccessKey=process.env.AWS_SECRET_ACCESS_KEY;
 if(!endpoint||!region||!accessKeyId||!secretAccessKey)return NextResponse.json({error:"Stockage non configuré."},{status:503});
 const s3=new S3Client({region,endpoint,forcePathStyle:true,credentials:{accessKeyId,secretAccessKey}});
 const url=await getSignedUrl(s3,new GetObjectCommand({Bucket:"delivery-evidence",Key:String(rows[0].evidence_storage_key)}),{expiresIn:300});
 return NextResponse.json({url});
}
