import {NextResponse} from "next/server";
import {neon} from "@neondatabase/serverless";
import {auth} from "@/lib/auth/server";
export const runtime="nodejs";export const dynamic="force-dynamic";
type C={params:Promise<{returnId:string}>};
export async function PATCH(req:Request,{params}:C){
 const {data}=await auth.getSession();if(!data?.user||!process.env.DATABASE_URL)return NextResponse.json({error:"Connexion requise."},{status:401});
 let b:{decision?:string;note?:string;refundAmount?:number;reference?:string};try{b=await req.json()}catch{return NextResponse.json({error:"Requête invalide."},{status:400})}
 const {returnId}=await params;const decision=String(b.decision||"");const note=String(b.note||"").trim();const amount=Number(b.refundAmount);const reference=String(b.reference||"").trim();
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(returnId)||!["approve","reject","received","refunded"].includes(decision)||note.length>1000||(decision==="refunded"&&(!Number.isFinite(amount)||amount<=0||reference.length<3||reference.length>120)))return NextResponse.json({error:"Décision invalide."},{status:400});
 const sql=neon(process.env.DATABASE_URL);const admins=await sql`SELECT p.id FROM public.profiles p JOIN public.user_roles r ON r.profile_id=p.id AND r.role='administrator'::public.account_role WHERE p.auth_user_id=${data.user.id} LIMIT 1`;
 if(!admins[0])return NextResponse.json({error:"Accès réservé à l'administration."},{status:403});
 const status=decision==="approve"?"approved":decision==="reject"?"rejected":decision==="received"?"received":"refunded";
 const rows=await sql`UPDATE public.return_requests SET status=${status},reviewed_by=${admins[0].id},reviewed_at=now(),resolution_note=${note||null},refund_amount_gdes=CASE WHEN ${decision}='refunded' THEN ${amount.toFixed(2)}::numeric ELSE refund_amount_gdes END,refund_reference=CASE WHEN ${decision}='refunded' THEN ${reference} ELSE refund_reference END,refund_status=CASE WHEN ${decision}='approve' THEN 'pending' WHEN ${decision}='reject' THEN 'rejected' WHEN ${decision}='refunded' THEN 'processed' ELSE refund_status END WHERE id=${returnId} AND (${decision}<>'refunded' OR EXISTS(SELECT 1 FROM public.order_items oi WHERE oi.id=public.return_requests.order_item_id AND oi.line_total_gdes >= ${amount.toFixed(2)}::numeric)) AND ((${decision}='approve' AND status='requested') OR (${decision}='reject' AND status='requested') OR (${decision}='received' AND status='approved') OR (${decision}='refunded' AND status='received')) RETURNING id,order_id`;
 if(!rows[0])return NextResponse.json({error:"Demande introuvable ou transition non autorisée."},{status:409});
 if(decision==="refunded")await sql`UPDATE public.payments SET status='refunded'::public.payment_status WHERE order_id=${rows[0].order_id} AND status='confirmed'::public.payment_status AND amount_gdes = ${amount.toFixed(2)}::numeric`;
 await sql`INSERT INTO public.audit_logs(actor_profile_id,action,entity_type,entity_id,metadata) VALUES(${admins[0].id},'return_request_reviewed','return_request',${returnId},jsonb_build_object('decision',${decision},'note',${note},'refund_amount_gdes',CASE WHEN ${decision}='refunded' THEN ${amount.toFixed(2)}::numeric ELSE NULL END,'refund_reference',CASE WHEN ${decision}='refunded' THEN ${reference} ELSE NULL END))`;
 return NextResponse.json({success:true});
}
