import {NextResponse} from "next/server";
import {neon} from "@neondatabase/serverless";
import {auth} from "@/lib/auth/server";
export const runtime="nodejs";export const dynamic="force-dynamic";
type C={params:Promise<{returnId:string}>};
export async function PATCH(req:Request,{params}:C){
 const {data}=await auth.getSession();if(!data?.user||!process.env.DATABASE_URL)return NextResponse.json({error:"Connexion requise."},{status:401});
 let b:{decision?:string;note?:string;refundAmount?:number;reference?:string};try{b=await req.json()}catch{return NextResponse.json({error:"Requête invalide."},{status:400})}
 const {returnId}=await params;const decision=String(b.decision||"");const note=String(b.note||"").trim();const amount=Number(b.refundAmount);const reference=String(b.reference||"").trim();
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(returnId)||!["approve","reject","received","refunded"].includes(decision)||note.length>1000||(decision==="refunded"&&(!Number.isFinite(amount)||amount<=0||amount>999999999||reference.length<3||reference.length>120)))return NextResponse.json({error:"Décision invalide."},{status:400});
 const sql=neon(process.env.DATABASE_URL);const admins=await sql`SELECT p.id FROM public.profiles p JOIN public.user_roles r ON r.profile_id=p.id AND r.role='administrator'::public.account_role WHERE p.auth_user_id=${data.user.id} LIMIT 1`;
 if(!admins[0])return NextResponse.json({error:"Accès réservé à l'administration."},{status:403});
 const status=decision==="approve"?"approved":decision==="reject"?"rejected":decision==="received"?"received":"refunded";
 const rows=await sql`
  WITH refunded AS (
   UPDATE public.return_requests rr
   SET status=${status},reviewed_by=${admins[0].id},reviewed_at=now(),
       resolution_note=${note||null},
       refund_amount_gdes=CASE WHEN ${decision}='refunded' THEN ${amount.toFixed(2)}::numeric ELSE rr.refund_amount_gdes END,
       refund_reference=CASE WHEN ${decision}='refunded' THEN ${reference} ELSE rr.refund_reference END,
       refund_status=CASE WHEN ${decision}='approve' THEN 'pending' WHEN ${decision}='reject' THEN 'rejected' WHEN ${decision}='refunded' THEN 'processed' ELSE rr.refund_status END
   WHERE rr.id=${returnId}
     AND (${decision}<>'refunded' OR EXISTS(
       SELECT 1 FROM public.order_items oi
       WHERE oi.id=rr.order_item_id AND oi.line_total_gdes >= ${amount.toFixed(2)}::numeric
     ))
     AND ((${decision}='approve' AND rr.status='requested')
       OR (${decision}='reject' AND rr.status='requested')
       OR (${decision}='received' AND rr.status='approved')
       OR (${decision}='refunded' AND rr.status='received'))
   RETURNING rr.id,rr.order_id,rr.refund_amount_gdes
  ), payment_updated AS (
   UPDATE public.payments pay
   SET status='refunded'::public.payment_status
   FROM refunded r
   WHERE ${decision}='refunded' AND pay.order_id=r.order_id
     AND pay.status='confirmed'::public.payment_status
     AND pay.amount_gdes=r.refund_amount_gdes
   RETURNING pay.id
  ), commission_adjusted AS (
   UPDATE public.commission_ledger cl
   SET reversed_amount_gdes=LEAST(
         cl.amount_gdes,
         cl.reversed_amount_gdes + round(r.refund_amount_gdes * cl.rate_percent / 100,2)
       ),
       status=CASE
         WHEN cl.status IN ('due','paid')
          AND LEAST(cl.amount_gdes,cl.reversed_amount_gdes + round(r.refund_amount_gdes * cl.rate_percent / 100,2)) >= cl.amount_gdes
         THEN 'reversed'
         ELSE cl.status
       END
   FROM refunded r
   WHERE ${decision}='refunded' AND cl.order_id=r.order_id
   RETURNING cl.id,cl.order_id,cl.reversed_amount_gdes,cl.amount_gdes,cl.status
  ), audit AS (
   INSERT INTO public.audit_logs(actor_profile_id,action,entity_type,entity_id,metadata)
   SELECT ${admins[0].id},'return_request_reviewed','return_request',r.id,
     jsonb_build_object(
       'decision',${decision},'note',${note},
       'refund_amount_gdes',CASE WHEN ${decision}='refunded' THEN r.refund_amount_gdes ELSE NULL END,
       'refund_reference',CASE WHEN ${decision}='refunded' THEN ${reference} ELSE NULL END,
       'commission_reversed_gdes',CASE WHEN ${decision}='refunded' THEN COALESCE(c.reversed_amount_gdes,0) ELSE NULL END
     )
   FROM refunded r LEFT JOIN commission_adjusted c ON c.order_id=r.order_id
   RETURNING id
  )
  SELECT r.id FROM refunded r
 `;
 if(!rows[0])return NextResponse.json({error:"Demande introuvable ou transition non autorisée."},{status:409});
 return NextResponse.json({success:true});
}
