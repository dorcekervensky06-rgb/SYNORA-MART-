import Link from "next/link";
import { redirect } from "next/navigation";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { signOut } from "@/app/auth/sign-up/actions";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const { data } = await auth.getSession();
  if (!data?.user) redirect("/auth/sign-in");

  let isSeller = false;
  let isAdministrator = false;
  if (process.env.DATABASE_URL) {
    const sql = neon(process.env.DATABASE_URL);
    const roles = await sql`
      SELECT
        EXISTS (
          SELECT 1 FROM public.profiles p
          JOIN public.user_roles r ON r.profile_id = p.id
          JOIN public.stores s ON s.owner_profile_id = p.id
          WHERE p.auth_user_id = ${data.user.id}
            AND r.role = 'seller'::public.account_role
            AND s.status = 'approved'::public.store_status
        ) AS is_seller,
        EXISTS (
          SELECT 1 FROM public.profiles p
          JOIN public.user_roles r ON r.profile_id = p.id
          WHERE p.auth_user_id = ${data.user.id}
            AND r.role = 'administrator'::public.account_role
        ) AS is_administrator
    `;
    isSeller = roles[0]?.is_seller === true;
    isAdministrator = roles[0]?.is_administrator === true;
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <Link className="brand" href="/">SYNORA Mart</Link>
        <p className="eyebrow">ESPACE PERSONNEL</p>
        <h1>Bienvenue, {data.user.name}</h1>
        <p className="muted">Votre compte est actif.</p>
        <dl className="account-details">
          <div><dt>Adresse e-mail</dt><dd>{data.user.email}</dd></div>
        </dl>
        {isSeller ? <><p><Link href="/vendeur/produits">Gérer mes produits</Link></p>
        <p><Link href="/vendeur/commandes">Gérer mes commandes</Link></p></> : <><p className="muted">Vous êtes actuellement en mode client. Les fonctionnalités vendeur seront accessibles après validation de votre boutique.</p><p><Link href="/vendeur/inscription">Déposer une demande pour devenir vendeur</Link></p></>}
        <p><Link href="/commandes">Suivre mes commandes</Link></p>
        {isAdministrator ? <div className="account-details">
          <h2>Administration</h2>
          <p><Link href="/admin/seller-invitations">Inviter un commerçant</Link></p>
          <p><Link href="/admin/seller-applications">Valider les boutiques</Link></p>
          <p><Link href="/admin/produits">Modérer les produits</Link></p>
          <p><Link href="/admin/parametres">Paramètres commerciaux</Link></p>
          <p><Link href="/admin/livraisons">Valider les rapports de livraison</Link></p>
          <p><Link href="/admin/operations">Gérer les retours, remboursements, Boost et signalements</Link></p>
        </div> : null}
        <form action={signOut}><button className="secondary-button">Se déconnecter</button></form>
      </section>
    </main>
  );
}
