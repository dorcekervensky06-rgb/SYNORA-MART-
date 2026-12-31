import Link from "next/link";
import { redirect } from "next/navigation";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { confirmCashOnDelivery, reviewOrderPayment, submitDeliveryReport, updateSellerOrderStatus } from "./actions";
import PaymentProofViewer from "./payment-proof-viewer";

export const dynamic="force-dynamic";
type Props={searchParams:Promise<{error?:string;updated?:string;paymentReviewed?:string}>};

export default async function SellerOrdersPage({searchParams}:Props){
 const params=await searchParams;
 const {data}=await auth.getSession();
 if(!data?.user||!process.env.DATABASE_URL)redirect("/auth/sign-in");
 const sql=neon(process.env.DATABASE_URL);
 const stores=await sql`
  SELECT s.id,s.name FROM public.stores s
  JOIN public.profiles p ON p.id=s.owner_profile_id
  JOIN public.user_roles r ON r.profile_id=p.id AND r.role='seller'::public.account_role
  WHERE p.auth_user_id=${data.user.id} AND s.status='approved'::public.store_status LIMIT 1
 `;
 if(!stores[0])redirect("/account");
 const storeId=String(stores[0].id);
 const orders=await sql`
  SELECT o.id,o.order_number,o.status,o.subtotal_gdes,o.delivery_fee_gdes,o.total_gdes,o.created_at,
         p.full_name AS customer_name,p.phone AS customer_phone,
         pay.method,pay.status AS payment_status, dr.id AS delivery_report_id,\n         dr.validation_status AS report_status, dr.customer_confirmed_at, dr.amount_paid_gdes
  FROM public.orders o
  JOIN public.profiles p ON p.id=o.buyer_profile_id
  LEFT JOIN public.payments pay ON pay.order_id=o.id\n  LEFT JOIN public.delivery_reports dr ON dr.order_id=o.id
  WHERE o.store_id=${storeId}
  ORDER BY o.created_at DESC LIMIT 100
 `;
 const items=await sql`
  SELECT oi.order_id,oi.product_title_snapshot,oi.quantity,oi.unit_price_gdes,oi.line_total_gdes
  FROM public.order_items oi JOIN public.orders o ON o.id=oi.order_id
  WHERE o.store_id=${storeId} ORDER BY oi.order_id
 `;
 const itemsByOrder=new Map<string,typeof items>();
 for(const item of items){const id=String(item.order_id);itemsByOrder.set(id,[...(itemsByOrder.get(id)||[]),item]);}
 return <main className="auth-shell"><section className="auth-card seller-catalog">
  <Link className="brand" href="/">SYNORA Mart</Link><p className="eyebrow">ESPACE VENDEUR</p><h1>Mes commandes</h1>
  <p className="muted">{String(stores[0].name)}</p>
  {params.error?<p className="form-error">Impossible de traiter cette opération.</p>:null}
  {params.updated||params.paymentReviewed?<p className="muted">Mise à jour enregistrée.</p>:null}
  {orders.length===0?<p className="muted">Aucune commande reçue.</p>:orders.map(order=><article className="account-details" key={String(order.id)}>
   <h2>{String(order.order_number)}</h2>
   <p><strong>Client :</strong> {String(order.customer_name)} · {String(order.customer_phone??"Téléphone non renseigné")}</p>
   <p><strong>Statut :</strong> {String(order.status)} · <strong>Paiement :</strong> {String(order.payment_status??"pending")}</p>
   {(itemsByOrder.get(String(order.id))||[]).map((item,i)=><p key={i}>{String(item.product_title_snapshot)} × {String(item.quantity)} — {Number(item.line_total_gdes).toLocaleString("fr-FR")} GDS</p>)}
   <p><strong>Sous-total :</strong> {Number(order.subtotal_gdes).toLocaleString("fr-FR")} GDS · <strong>Livraison :</strong> {Number(order.delivery_fee_gdes).toLocaleString("fr-FR")} GDS · <strong>Total :</strong> {Number(order.total_gdes).toLocaleString("fr-FR")} GDS</p>
   {order.status==="pending"?<form action={updateSellerOrderStatus}><input type="hidden" name="orderId" value={String(order.id)}/><input type="hidden" name="status" value="accepted"/><button className="primary-button">Accepter la commande</button></form>:null}
   {order.status==="accepted"?<form action={updateSellerOrderStatus}><input type="hidden" name="orderId" value={String(order.id)}/><input type="hidden" name="status" value="preparing"/><button className="primary-button">Démarrer la préparation</button></form>:null}
   {order.status==="preparing"?<form action={updateSellerOrderStatus}><input type="hidden" name="orderId" value={String(order.id)}/><input type="hidden" name="status" value="shipped"/><button className="primary-button">Confirmer l'expédition</button></form>:null}
   {order.status==="shipped"&&!order.delivery_report_id?<form action={submitDeliveryReport} className="auth-form">
    <h3>Rapport de livraison obligatoire</h3>
    <input type="hidden" name="orderId" value={String(order.id)}/>
    <label>Montant encaissé (GDS)<input name="amountPaid" type="number" min="0" step="0.01" defaultValue={String(order.total_gdes)} required/></label>
    <label>Notes de livraison<textarea name="notes" rows={2} maxLength={1000}/></label>
    <button className="primary-button">Soumettre le rapport de livraison</button>
   </form>:null}
   {order.delivery_report_id?<p className="muted">Rapport de livraison : {String(order.report_status)} · Montant déclaré : {Number(order.amount_paid_gdes).toLocaleString("fr-FR")} GDS · Confirmation client : {order.customer_confirmed_at?"reçue":"en attente"}</p>:null}
   {order.method==="cash_on_delivery"&&order.payment_status==="pending"&&order.customer_confirmed_at?<form action={confirmCashOnDelivery}><input type="hidden" name="orderId" value={String(order.id)}/><button className="primary-button">Confirmer le paiement à la livraison</button></form>:null}
   {order.payment_status==="proof_submitted"?<div className="payment-review"><PaymentProofViewer orderId={String(order.id)}/><div className="admin-actions">
    <form action={reviewOrderPayment}><input type="hidden" name="orderId" value={String(order.id)}/><input type="hidden" name="decision" value="confirmed"/><button className="primary-button">Confirmer le paiement</button></form>
    <form action={reviewOrderPayment}><input type="hidden" name="orderId" value={String(order.id)}/><input type="hidden" name="decision" value="rejected"/><button className="secondary-button">Rejeter la preuve</button></form>
   </div></div>:null}
  </article>)}
  <p className="muted"><Link href="/vendeur/produits">Retour au catalogue</Link></p>
 </section></main>;
}
