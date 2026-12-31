import Link from "next/link";
import { redirect } from "next/navigation";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { reviewDeliveryReport } from "./actions";
import DeliveryEvidenceViewer from "./evidence-viewer";

export const dynamic="force-dynamic";
type Props={searchParams:Promise<{error?:string;reviewed?:string}>};

export default async function AdminDeliveryReportsPage({searchParams}:Props){
 const params=await searchParams;
 const {data}=await auth.getSession();
 if(!data?.user||!process.env.DATABASE_URL)redirect("/auth/sign-in");
 const sql=neon(process.env.DATABASE_URL);
 const admins=await sql`SELECT p.id FROM public.profiles p JOIN public.user_roles r ON r.profile_id=p.id WHERE p.auth_user_id=${data.user.id} AND r.role='administrator'::public.account_role LIMIT 1`;
 if(!admins[0])redirect("/account");
 const reports=await sql`
  SELECT dr.id,dr.order_id,dr.delivered_at,dr.amount_paid_gdes,dr.notes,dr.customer_confirmed_at,
         o.order_number,o.total_gdes,o.status,s.name AS store_name,
         buyer.full_name AS customer_name,buyer.phone AS customer_phone
  FROM public.delivery_reports dr
  JOIN public.orders o ON o.id=dr.order_id
  JOIN public.stores s ON s.id=o.store_id
  JOIN public.profiles buyer ON buyer.id=o.buyer_profile_id
  WHERE dr.validation_status='pending' AND dr.customer_confirmed_at IS NOT NULL
  ORDER BY dr.delivered_at DESC LIMIT 100
 `;
 return <main className="auth-shell"><section className="auth-card seller-catalog">
  <Link className="brand" href="/">SYNORA Mart</Link><p className="eyebrow">ADMINISTRATION</p><h1>Rapports de livraison</h1>
  {params.error?<p className="form-error">Impossible de traiter ce rapport.</p>:null}
  {params.reviewed?<p className="muted">Décision enregistrée.</p>:null}
  {reports.length===0?<p className="muted">Aucun rapport en attente de validation.</p>:reports.map(report=><article className="account-details" key={String(report.id)}>
   <h2>{String(report.order_number)}</h2><p><strong>Boutique :</strong> {String(report.store_name)}</p>
   <p><strong>Client :</strong> {String(report.customer_name)} · {String(report.customer_phone??"")}</p>
   <p><strong>Montant déclaré :</strong> {Number(report.amount_paid_gdes).toLocaleString("fr-FR")} GDS · <strong>Commande :</strong> {String(report.status)}</p>
   <p><strong>Date :</strong> {new Date(String(report.delivered_at)).toLocaleString("fr-FR")} · <strong>Réception client :</strong> confirmée</p>
   {report.notes?<p>{String(report.notes)}</p>:null}
   <DeliveryEvidenceViewer reportId={String(report.id)}/>
   <div className="admin-actions">
    <form action={reviewDeliveryReport}><input type="hidden" name="reportId" value={String(report.id)}/><input type="hidden" name="decision" value="approved"/><button className="primary-button">Valider le rapport</button></form>
    <form action={reviewDeliveryReport}><input type="hidden" name="reportId" value={String(report.id)}/><input type="hidden" name="decision" value="rejected"/><button className="secondary-button">Rejeter le rapport</button></form>
   </div>
  </article>)}
  <p><Link href="/admin/parametres">Paramètres commerciaux</Link></p><p className="muted"><Link href="/account">Retour au compte</Link></p>
 </section></main>;
}
