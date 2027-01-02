import { NextResponse } from "next/server";
import { HeadObjectCommand,S3Client } from "@aws-sdk/client-s3";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { hasExpectedFileSignature } from "@/lib/storage/file-signature";

export const runtime="nodejs";
const allowed=new Set(["image/jpeg","image/png","image/webp","application/pdf"]);

export async function POST(request:Request,context:{params:Promise<{orderId:string}>}){
 const {data}=await auth.getSession();
 if(!data?.user||!process.env.DATABASE_URL)return NextResponse.json({error:"Connexion requise."},{status:401});
 const {orderId}=await context.params;
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId))return NextResponse.json({error:"Commande invalide."},{status:400});
 let body:{key?:string;amountPaid?:number;notes?:string};try{body=await request.json();}catch{return NextResponse.json({error:"Requête invalide."},{status:400});}
 const key=String(body.key??""),amount=Number(body.amountPaid),notes=String(body.notes??"").trim();
 if(!key.startsWith(`deliveries/${orderId}/`)||key.length>1024||!Number.isFinite(amount)||amount<0||amount>999999999||notes.length>1000){
  return NextResponse.json({error:"Informations du rapport invalides."},{status:400});
 }
 const endpoint=process.env.AWS_ENDPOINT_URL_S3,region=process.env.AWS_REGION;
 const accessKeyId=process.env.AWS_ACCESS_KEY_ID,secretAccessKey=process.env.AWS_SECRET_ACCESS_KEY;
 if(!endpoint||!region||!accessKeyId||!secretAccessKey)return NextResponse.json({error:"Stockage non configuré."},{status:503});
 const s3=new S3Client({region,endpoint,forcePathStyle:true,credentials:{accessKeyId,secretAccessKey}});
 let head;try{head=await s3.send(new HeadObjectCommand({Bucket:"delivery-evidence",Key:key}));}
 catch{return NextResponse.json({error:"Fichier de preuve introuvable."},{status:400});}
 if(!head.ContentType||!allowed.has(head.ContentType)||!head.ContentLength||head.ContentLength>5*1024*1024){
  return NextResponse.json({error:"Fichier invalide ou supérieur à 5 Mo."},{status:413});
 }
 if(!await hasExpectedFileSignature(s3,"delivery-evidence",key,head.ContentType)){
  return NextResponse.json({error:"Le contenu du fichier ne correspond pas à son format déclaré."},{status:415});
 }
 const sql=neon(process.env.DATABASE_URL);
 const rows=await sql`
  WITH seller AS (
   SELECT p.id AS profile_id,o.id AS order_id
   FROM public.orders o
   JOIN public.stores s ON s.id=o.store_id
   JOIN public.profiles p ON p.id=s.owner_profile_id
   JOIN public.user_roles r ON r.profile_id=p.id AND r.role='seller'::public.account_role
   WHERE o.id=${orderId} AND p.auth_user_id=${data.user.id}
     AND s.status='approved'::public.store_status
     AND o.status='shipped'::public.order_status
     AND ${amount} <= o.total_gdes
     AND NOT EXISTS(SELECT 1 FROM public.delivery_reports dr WHERE dr.order_id=o.id)
   LIMIT 1
  ), inserted AS (
   INSERT INTO public.delivery_reports
    (order_id,submitted_by,delivered_at,amount_paid_gdes,notes,evidence_storage_key)
   SELECT order_id,profile_id,now(),${amount.toFixed(2)},${notes||null},${key}
   FROM seller
   ON CONFLICT (order_id) DO NOTHING
   RETURNING id,order_id,submitted_by
  ), audit AS (
   INSERT INTO public.audit_logs(actor_profile_id,action,entity_type,entity_id,metadata)
   SELECT submitted_by,'delivery_report_submitted','order',order_id,
     jsonb_build_object('amount_paid_gdes',${amount.toFixed(2)},'evidence_attached',true)
   FROM inserted RETURNING id
  )
  SELECT id FROM inserted
 `;
 if(!rows[0])return NextResponse.json({error:"Impossible d'enregistrer le rapport de cette commande."},{status:403});
 return NextResponse.json({success:true},{status:201});
}
