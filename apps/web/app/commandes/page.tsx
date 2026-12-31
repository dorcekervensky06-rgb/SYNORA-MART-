import Link from "next/link";
import { redirect } from "next/navigation";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { confirmDeliveryReceipt } from "./actions";

export const dynamic="force-dynamic";
type Props={searchParams:Promise<{error?:string;confirmed?:string}>};

export default async function CustomerOrdersPage({searchParams}:Props){
 const params=await searchParams;
 const {data}=await auth.getSession();
 if(!data?.user||!process.env.DATABASE_URL)redirect("/auth/sign-in");
 const sql=neon(process.env.DATABASE_URL);
 const orders=await sql`
  SELECT o.id,o.order_number,o.status,o.subtotal_gdes,o.delivery_fee_gdes,o.total_gdes,o.created_at,
         s.name AS store_name,pay.method,pay.status AS payment_status,
         dr.validation_status AS report_status,dr.customer_confirmed_at
  FROM public.orders o
  JOIN public.profiles p ON p.id=o.buyer_profile_id
  JOIN public.stores s ON s.id=o.store_id
  LEFT JOIN public.payments pay ON pay.order_id=o.id
  LEFT JOIN public.delivery_reports dr ON dr.order_id=o.id
  WHERE p.auth_user_id=${data.user.id}
  ORDER BY o.created_at DESC LIMIT 100
 `;
 const items=await sql`
  SELECT oi.order_id,oi.product_title_snapshot,oi.quantity,oi.line_total_gdes
  FROM public.order_items oi JOIN public.orders o ON o.id=oi.order_id
  JOIN public.profiles p ON p.id=o.buyer_profile_id
  WHERE p.auth_user_id=${data.user.id} ORDER BY o.created_at DESC
 `;
 const byOrder=new Map<string,typeof items>();
 for(const item of items){const id=String(item.order_id);byOrder.set(id,[...(byOrder.get(id)||[]),item]);}
 return <main className="auth-shell"><section className="auth-card seller-catalog">
  <Link className="brand" href="/">SYNORA Mart</Link><p className="eyebrow">ESPACE CLIENT</p><h1>Mes commandes</h1>
  {params.error?<p className="form-error">Impossible de confirmer cette livraison. Contactez le support si le problème persiste.</p>:null}
  {params.confirmed?<p className="muted">Réception confirmée. Merci pour votre achat.</p>:null}
  {orders.length===0?<p className="muted">Vous n'avez pas encore passé de commande. <Link href="/boutique">Découvrir la boutique</Link></p>:orders.map(order=><article className="account-details" key={String(order.id)}>
   <h2>{String(order.order_number)}</h2><p>{String(order.store_name)} · {String(order.status)}</p>
   {(byOrder.get(String(order.id))||[]).map((item,i)=><p key={i}>{String(item.product_title_snapshot)} × {String(item.quantity)} — {Number(item.line_total_gdes).toLocaleString("fr-FR")} GDS</p>)}
   <p><strong>Total :</strong> {Number(order.total_gdes).toLocaleString("fr-FR")} GDS · <strong>Paiement :</strong> {String(order.payment_status??"pending")}</p>
   {order.status==="shipped"&&order.report_status==="pending"&&!order.customer_confirmed_at?<form action={confirmDeliveryReceipt}><input type="hidden" name="orderId" value={String(order.id)}/><button className="primary-button">Confirmer la réception</button></form>:null}
   {order.status==="delivered"?<p className="muted">Réception confirmée.</p>:null}
  </article>)}
  <p><Link href="/boutique">Continuer mes achats</Link></p><p className="muted"><Link href="/account">Retour au compte</Link></p>
 </section></main>;
}
