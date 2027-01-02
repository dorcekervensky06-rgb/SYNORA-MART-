import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";

export const runtime="nodejs";
const types:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","application/pdf":"pdf"};

export async function POST(request:Request,context:{params:Promise<{orderId:string}>}){
 const {data}=await auth.getSession();
 if(!data?.user||!process.env.DATABASE_URL)return NextResponse.json({error:"Connexion requise."},{status:401});
 const {orderId}=await context.params;
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId))return NextResponse.json({error:"Commande invalide."},{status:400});
 let body:{contentType?:string};try{body=await request.json();}catch{return NextResponse.json({error:"Requête invalide."},{status:400});}
 const contentType=String(body.contentType??"");
 if(!types[contentType])return NextResponse.json({error:"Formats acceptés : JPG, PNG, WebP ou PDF."},{status:415});
 const sql=neon(process.env.DATABASE_URL);
 const rows=await sql`
  SELECT o.id FROM public.orders o
  JOIN public.stores s ON s.id=o.store_id
  JOIN public.profiles p ON p.id=s.owner_profile_id
  JOIN public.user_roles r ON r.profile_id=p.id AND r.role='seller'::public.account_role
  WHERE o.id=${orderId} AND p.auth_user_id=${data.user.id}
    AND s.status='approved'::public.store_status
    AND o.status='shipped'::public.order_status
    AND NOT EXISTS(SELECT 1 FROM public.delivery_reports dr WHERE dr.order_id=o.id)
  LIMIT 1
 `;
 if(!rows[0])return NextResponse.json({error:"Cette commande ne peut pas recevoir de rapport de livraison."},{status:403});
 const endpoint=process.env.AWS_ENDPOINT_URL_S3,region=process.env.AWS_REGION;
 const accessKeyId=process.env.AWS_ACCESS_KEY_ID,secretAccessKey=process.env.AWS_SECRET_ACCESS_KEY;
 if(!endpoint||!region||!accessKeyId||!secretAccessKey)return NextResponse.json({error:"Stockage non configuré."},{status:503});
 const key=`deliveries/${orderId}/${randomUUID()}.${types[contentType]}`;
 const s3=new S3Client({region,endpoint,forcePathStyle:true,credentials:{accessKeyId,secretAccessKey}});
 const uploadUrl=await getSignedUrl(s3,new PutObjectCommand({Bucket:"delivery-evidence",Key:key,ContentType:contentType}),{expiresIn:300});
 return NextResponse.json({uploadUrl,key,requiredHeaders:{"Content-Type":contentType}});
}
