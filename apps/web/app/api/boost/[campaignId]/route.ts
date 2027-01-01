import {NextResponse} from "next/server";
import {neon} from "@neondatabase/serverless";
import {auth} from "@/lib/auth/server";
export const runtime="nodejs";export const dynamic="force-dynamic";
type C={params:Promise<{campaignId:string}>};
export async function POST(req:Request,{params}:C){
 const {data}=await auth.getSession();if(!data?.user||!process.env.DATABASE_URL)return NextResponse.json({error:"Connexion requise."},{status:401});
 let b:{proofKey?:string;method?:string};try{b=await req.json()}catch{return NextResponse.json({error:"Requête invalide."},{status:400})}
 const {campaignId}=await params;const key=String(b.proofKey||"");const method=String(b.method||"");
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(campaignId)||key.length<8||key.length>500||!["moncash","natcash"].includes(method))return NextResponse.json({error:"Preuve invalide."},{status:400});
 const sql=neon(process.env.DATABASE_URL);
 const rows=await sql`UPDATE public.promotion_campaigns pc SET payment_method=${method}::public.payment_method,payment_proof_storage_key=${key},payment_status='proof_submitted' WHERE pc.id=${campaignId} AND pc.payment_status='pending' AND EXISTS(SELECT 1 FROM public.stores s JOIN public.profiles p ON p.id=s.owner_profile_id WHERE s.id=pc.store_id AND p.auth_user_id=${data.user.id}) RETURNING id`;
 if(!rows[0])return NextResponse.json({error:"Campagne introuvable ou déjà soumise."},{status:404});
 return NextResponse.json({success:true});
}
export async function PATCH(req:Request,{params}:C){
 const {data}=await auth.getSession();if(!data?.user||!process.env.DATABASE_URL)return NextResponse.json({error:"Connexion requise."},{status:401});
 let b:{decision?:string;note?:string};try{b=await req.json()}catch{return NextResponse.json({error:"Requête invalide."},{status:400})}
 const {campaignId}=await params;const decision=String(b.decision||"");
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(campaignId)||!["confirm_payment","reject_payment","cancel"].includes(decision))return NextResponse.json({error:"Décision invalide."},{status:400});
 const sql=neon(process.env.DATABASE_URL);
 const a=await sql`SELECT p.id FROM public.profiles p JOIN public.user_roles r ON r.profile_id=p.id AND r.role='administrator'::public.account_role WHERE p.auth_user_id=${data.user.id} LIMIT 1`;
 if(!a[0])return NextResponse.json({error:"Accès réservé à l'administration."},{status:403});
 const rows=await sql`UPDATE public.promotion_campaigns SET payment_status=CASE WHEN ${decision}='confirm_payment' THEN 'confirmed' WHEN ${decision}='reject_payment' THEN 'rejected' ELSE payment_status END,status=CASE WHEN ${decision}='confirm_payment' THEN 'active' WHEN ${decision}='cancel' THEN 'cancelled' ELSE status END,reviewed_by=${a[0].id},reviewed_at=now(),admin_note=${String(b.note||"").slice(0,500)||null} WHERE id=${campaignId} AND ((${decision}='confirm_payment' AND payment_status='proof_submitted') OR (${decision}='reject_payment' AND payment_status='proof_submitted') OR (${decision}='cancel' AND status IN ('pending','active'))) RETURNING id`;
 if(!rows[0])return NextResponse.json({error:"Campagne introuvable ou preuve non soumise."},{status:409});
 return NextResponse.json({success:true});
}
