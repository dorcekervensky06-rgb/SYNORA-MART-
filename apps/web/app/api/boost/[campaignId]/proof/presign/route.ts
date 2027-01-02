import {randomUUID} from "node:crypto";
import {NextResponse} from "next/server";
import {S3Client,PutObjectCommand} from "@aws-sdk/client-s3";
import {getSignedUrl} from "@aws-sdk/s3-request-presigner";
import {neon} from "@neondatabase/serverless";
import {auth} from "@/lib/auth/server";
export const runtime="nodejs";
const bucket="payment-proofs";const types:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","application/pdf":"pdf"};
type C={params:Promise<{campaignId:string}>};
export async function POST(req:Request,{params}:C){
 const {data}=await auth.getSession();if(!data?.user||!process.env.DATABASE_URL)return NextResponse.json({error:"Connexion requise."},{status:401});
 const {campaignId}=await params;if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(campaignId))return NextResponse.json({error:"Campagne invalide."},{status:400});
 let b:{contentType?:string;method?:string};try{b=await req.json()}catch{return NextResponse.json({error:"Requête invalide."},{status:400})}
 const type=String(b.contentType||"");const method=String(b.method||"");if(!types[type]||!["moncash","natcash"].includes(method))return NextResponse.json({error:"Format ou mode de paiement invalide."},{status:415});
 const sql=neon(process.env.DATABASE_URL);const own=await sql`SELECT pc.id FROM public.promotion_campaigns pc JOIN public.stores s ON s.id=pc.store_id JOIN public.profiles p ON p.id=s.owner_profile_id WHERE pc.id=${campaignId} AND p.auth_user_id=${data.user.id} AND pc.payment_status='pending' LIMIT 1`;if(!own[0])return NextResponse.json({error:"Campagne introuvable."},{status:404});
 const endpoint=process.env.AWS_ENDPOINT_URL_S3,region=process.env.AWS_REGION,accessKeyId=process.env.AWS_ACCESS_KEY_ID,secretAccessKey=process.env.AWS_SECRET_ACCESS_KEY;if(!endpoint||!region||!accessKeyId||!secretAccessKey)return NextResponse.json({error:"Stockage non configuré."},{status:503});
 const key="boost/"+campaignId+"/"+randomUUID()+"."+types[type];const s3=new S3Client({region,endpoint,forcePathStyle:true,credentials:{accessKeyId,secretAccessKey}});const uploadUrl=await getSignedUrl(s3,new PutObjectCommand({Bucket:bucket,Key:key,ContentType:type}),{expiresIn:300});return NextResponse.json({uploadUrl,key,method,requiredHeaders:{"Content-Type":type}});
}
