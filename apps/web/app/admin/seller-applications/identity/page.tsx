import Link from "next/link";
import { redirect } from "next/navigation";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { reviewNewSellerApplication } from "../actions";

export const dynamic = "force-dynamic";

export default async function IdentitySellerApplicationsPage() {
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) redirect("/auth/sign-in");
  const sql = neon(process.env.DATABASE_URL);
  const admins = await sql\`
    SELECT p.id FROM public.profiles p
    JOIN public.user_roles r ON r.profile_id=p.id AND r.role='administrator'::public.account_role
    WHERE p.auth_user_id=\${data.user.id} LIMIT 1
  \`;
  if (!admins[0]) redirect("/account");
  const applications = await sql\`
    SELECT id, legal_first_name, legal_last_name, email, phone, store_name, zone,
           product_type, description, created_at
    FROM public.seller_applications
    WHERE status='pending'
    ORDER BY created_at ASC LIMIT 100
  \`;
  return (
    <main className="auth-shell"><section className="auth-card">
      <Link className="brand" href="/">SYNORA Mart</Link>
      <p className="eyebrow">ADMINISTRATION · IDENTITÉ</p>
      <h1>Vérification des vendeurs</h1>
      <p className="muted">Les données légales et les pièces d'identité de cette page sont privées.</p>
      {applications.length === 0 ? <p className="muted">Aucune demande en attente.</p> : applications.map((a) => (
        <article className="account-details" key={String(a.id)}>
          <h2>{String(a.store_name)}</h2>
          <p><strong>Nom légal :</strong> {String(a.legal_first_name)} {String(a.legal_last_name)}</p>
          <p><strong>E-mail :</strong> {String(a.email)}</p>
          <p><strong>Téléphone :</strong> {String(a.phone)}</p>
          <p><strong>Zone :</strong> {String(a.zone)}</p>
          <p><strong>Produits :</strong> {String(a.product_type)}</p>
          {a.description ? <p>{String(a.description)}</p> : null}
          <p><Link href={\`/api/admin/seller-applications/\${String(a.id)}/document\`} target="_blank">Consulter la pièce d'identité</Link></p>
          <form action={reviewNewSellerApplication} className="auth-form">
            <input type="hidden" name="applicationId" value={String(a.id)} />
            <label>Note administrative<textarea name="adminNote" rows={2} maxLength={1000} /></label>
            <div className="admin-actions">
              <button className="primary-button" name="decision" value="approve">Vérifier et approuver</button>
              <button className="secondary-button" name="decision" value="reject">Refuser</button>
            </div>
          </form>
        </article>
      ))}
      <p><Link href="/admin/seller-applications">Retour aux demandes de vendeurs</Link></p>
    </section></main>
  );
}
