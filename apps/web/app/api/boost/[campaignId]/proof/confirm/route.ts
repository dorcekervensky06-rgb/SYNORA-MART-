import {NextResponse} from "next/server";
import {HeadObjectCommand,S3Client} from "@aws-sdk/client-s3";
import {neon} from "@neondatabase/serverless";
import {auth} from "@/lib/auth/server";
import {hasExpectedFileSignature} from "@/lib/storage/file-signature";
export const runtime="nodejs";type C={params:Promise<{campaignId:string}>};
const allowed=new Set(["image/jpeg","image/png","image/webp","application/pdf"]);
export async function POST(req:Request,{params}:C){
 const {data}=await auth.getSession();if(!data?.user||!process.env.DATABASE_URL)return NextResponse.json({error:"Connexion requise."},{status:401});
 const {campaignId}=await params;let b:{key?:string;method?:string};try{b=await req.json()}catch{return NextResponse.json({error:"Requête invalide."},{status:400})}
 const key=String(b.key||""),method=String(b.method||"");if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(campaignId)||!key.startsWith("boost/"+campaignId+"/")||key.length>1024||!["moncash","natcash"].includes(method))return NextResponse.json({error:"Preuve invalide."},{status:400});
 const endpoint=process.env.AWS_ENDPOINT_URL_S3,region=process.env.AWS_REGION,accessKeyId=process.env.AWS_ACCESS_KEY_ID,secretAccessKey=process.env.AWS_SECRET_ACCESS_KEY;if(!endpoint||!region||!accessKeyId||!secretAccessKey)return NextResponse.json({error:"Stockage non configuré."},{status:503});
 const s3=new S3Client({region,endpoint,forcePathStyle:true,credentials:{accessKeyId,secretAccessKey}});let head;try{head=await s3.send(new HeadObjectCommand({Bucket:"payment-proofs",Key:key}));}catch{return NextResponse.json({error:"Preuve introuvable."},{status:400});}
 if(!head.ContentType||!allowed.has(head.ContentType)||!head.ContentLength||head.ContentLength>5*1024*1024)return NextResponse.json({error:"Fichier invalide ou supérieur à 5 Mo."},{status:413});
 if(!await hasExpectedFileSignature(s3,"payment-proofs",key,head.ContentType))return NextResponse.json({error:"Le contenu du fichier ne correspond pas à son format déclaré."},{status:415});
 const sql=neon(process.env.DATABASE_URL);const rows=await sql`UPDATE public.promotion_campaigns pc SET payment_method=${method}::public.payment_method,payment_proof_storage_key=${key},payment_status='proof_submitted' WHERE pc.id=${campaignId} AND pc.payment_status='pending' AND EXISTS(SELECT 1 FROM public.stores s JOIN public.profiles p ON p.id=s.owner_profile_id WHERE s.id=pc.store_id AND p.auth_user_id=${data.user.id}) RETURNING id`;if(!rows[0])return NextResponse.json({error:"Campagne introuvable ou déjà soumise."},{status:404});return NextResponse.json({success:true});
}
