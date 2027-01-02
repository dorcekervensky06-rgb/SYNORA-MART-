import Link from "next/link";
import { redirect } from "next/navigation";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

function amount(value: unknown) {
  return Number(value ?? 0).toLocaleString("fr-FR", { maximumFractionDigits: 2 });
}

export default async function AdminStatisticsPage() {
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) redirect("/auth/sign-in");
  const sql = neon(process.env.DATABASE_URL);
  const admins = await sql`
    SELECT p.id FROM public.profiles p
    JOIN public.user_roles r ON r.profile_id = p.id
    WHERE p.auth_user_id = ${data.user.id}
      AND r.role = 'administrator'::public.account_role LIMIT 1
  `;
  if (!admins[0]) redirect("/account");

  const [overview, zones, commissions, recentOrders] = await Promise.all([
    sql`
      SELECT
        (SELECT count(*)::int FROM public.profiles) AS users,
        (SELECT count(*)::int FROM public.stores WHERE status = 'approved'::public.store_status) AS approved_stores,
        (SELECT count(*)::int FROM public.products WHERE status = 'published'::public.product_status) AS published_products,
        (SELECT count(*)::int FROM public.orders) AS orders,
        (SELECT COALESCE(sum(total_gdes),0) FROM public.orders WHERE status = 'delivered'::public.order_status) AS delivered_sales_gdes
    `,
    sql`
      SELECT COALESCE(NULLIF(trim(city),''),'Zone non renseignée') AS zone,
             count(*)::int AS users
      FROM public.profiles GROUP BY 1 ORDER BY users DESC, zone ASC LIMIT 30
    `,
    sql`
      SELECT
        COALESCE(sum(amount_gdes),0) AS commission_brute,
        COALESCE(sum(reversed_amount_gdes),0) AS commission_annulee,
        COALESCE(sum(GREATEST(amount_gdes-reversed_amount_gdes,0)) FILTER (WHERE status='due'),0) AS commission_due,
        COALESCE(sum(GREATEST(amount_gdes-reversed_amount_gdes,0)) FILTER (WHERE status='paid'),0) AS commission_payee,
        count(*)::int AS entries
      FROM public.commission_ledger
    `,
    sql`
      SELECT o.order_number, o.status, o.total_gdes, o.created_at,
             COALESCE(NULLIF(trim(p.city),''),'Zone non renseignée') AS buyer_zone,
             s.name AS store_name
      FROM public.orders o
      JOIN public.profiles p ON p.id=o.buyer_profile_id
      JOIN public.stores s ON s.id=o.store_id
      ORDER BY o.created_at DESC LIMIT 15
    `
  ]);

  const stats = overview[0] ?? {};
  const fees = commissions[0] ?? {};
  return (
    <main className="auth-shell">
      <section className="auth-card seller-catalog">
        <Link className="brand" href="/">SYNORA Mart</Link>
        <p className="eyebrow">ADMINISTRATION</p>
        <h1>Tableau de bord statistique</h1>
        <p className="muted">Indicateurs globaux et répartition des utilisateurs par zone déclarée. Données réservées aux administrateurs.</p>
        <div className="feature-grid">
          <article className="account-details"><p className="muted">Utilisateurs inscrits</p><h2>{amount(stats.users)}</h2></article>
          <article className="account-details"><p className="muted">Boutiques approuvées</p><h2>{amount(stats.approved_stores)}</h2></article>
          <article className="account-details"><p className="muted">Produits publiés</p><h2>{amount(stats.published_products)}</h2></article>
          <article className="account-details"><p className="muted">Commandes</p><h2>{amount(stats.orders)}</h2></article>
          <article className="account-details"><p className="muted">Ventes livrées (GDS)</p><h2>{amount(stats.delivered_sales_gdes)}</h2></article>
        </div>
        <section className="account-details">
          <h2>Utilisateurs par zone</h2>
          {zones.length ? zones.map((item) => <div className="zone-row" key={String(item.zone)}>
            <strong>{String(item.zone)}</strong><span>{amount(item.users)} utilisateur(s)</span>
          </div>) : <p className="muted">Aucune donnée disponible.</p>}
        </section>
        <section className="account-details">
          <h2>Suivi des commissions (GDS)</h2>
          <p>Commission brute enregistrée : <strong>{amount(fees.commission_brute)}</strong></p>
          <p>Commission annulée par remboursement : <strong>{amount(fees.commission_annulee)}</strong></p>
          <p>Commission à recouvrer, statut « due » : <strong>{amount(fees.commission_due)}</strong></p>
          <p>Commission marquée payée : <strong>{amount(fees.commission_payee)}</strong></p>
          <p className="muted">Ces montants reflètent le registre interne, pas une confirmation bancaire ni un paiement automatique.</p>
        </section>
        <section className="account-details">
          <h2>Commandes récentes</h2>
          {recentOrders.length ? recentOrders.map((order) => <div className="zone-row" key={String(order.order_number)}>
            <div><strong>{String(order.order_number)}</strong><p className="muted">{String(order.store_name)} · {String(order.buyer_zone)} · {String(order.status)}</p></div>
            <strong>{amount(order.total_gdes)} GDS</strong>
          </div>) : <p className="muted">Aucune commande enregistrée.</p>}
        </section>
        <p><Link href="/admin/parametres">Paramètres commerciaux et zones de livraison</Link></p>
        <p className="muted"><Link href="/account">Retour au compte</Link></p>
      </section>
    </main>
  );
}
