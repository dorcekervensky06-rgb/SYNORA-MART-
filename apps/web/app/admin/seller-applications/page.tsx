import Link from "next/link";
import { redirect } from "next/navigation";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { reviewSellerApplication } from "./actions";

export const dynamic = "force-dynamic";

export default async function SellerApplicationsPage() {
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) redirect("/auth/sign-in");

  const sql = neon(process.env.DATABASE_URL);
  const admins = await sql`
    SELECT p.id
    FROM public.profiles p
    JOIN public.user_roles r ON r.profile_id = p.id
    WHERE p.auth_user_id = ${data.user.id}
      AND r.role = 'administrator'::public.account_role
    LIMIT 1
  `;
  if (!admins[0]) redirect("/account");

  const applications = await sql`
    SELECT s.id, s.seller_code, s.name, s.city, s.product_type, s.description, s.created_at,
           p.full_name, p.email
    FROM public.stores s
    JOIN public.profiles p ON p.id = s.owner_profile_id
    WHERE s.status = 'pending'::public.store_status
    ORDER BY s.created_at ASC
    LIMIT 100
  `;

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <Link className="brand" href="/">SYNORA Mart</Link>
        <p className="eyebrow">ADMINISTRATION</p>
        <h1>Demandes de vendeurs</h1>
        <p><Link href="/admin/seller-applications/identity">Vérifier les nouvelles demandes et pièces d’identité</Link></p>
        <p className="muted">Examinez chaque boutique avant d'accorder les droits vendeur.</p>
        <p><Link href="/admin/seller-invitations">Gérer les invitations de commerçants</Link></p>
        {applications.length === 0 ? <p className="muted">Aucune demande en attente.</p> : applications.map((item) => (
          <article className="account-details" key={String(item.id)}>
            <h2>{String(item.name)}</h2>
            <p><strong>Responsable :</strong> {String(item.full_name)} ({String(item.email ?? "E-mail non renseigné")})</p>
            <p><strong>Ville :</strong> {String(item.city)}</p>
            <p><strong>Produits :</strong> {String(item.product_type)}</p>
            {item.description ? <p>{String(item.description)}</p> : null}
            <div className="admin-actions">
              <form action={reviewSellerApplication}>
                <input type="hidden" name="storeId" value={String(item.id)} />
                <input type="hidden" name="decision" value="approve" />
                <button className="primary-button">Approuver</button>
              </form>
              <form action={reviewSellerApplication}>
                <input type="hidden" name="storeId" value={String(item.id)} />
                <input type="hidden" name="decision" value="reject" />
                <button className="secondary-button">Refuser</button>
              </form>
            </div>
          </article>
        ))}
        <p className="muted"><Link href="/account">Retour au compte</Link></p>
      </section>
    </main>
  );
}
