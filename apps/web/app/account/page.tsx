import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { signOut } from "@/app/auth/sign-up/actions";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const { data } = await auth.getSession();
  if (!data?.user) redirect("/auth/sign-in");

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
        <p className="muted">Vous êtes actuellement en mode client. Les fonctionnalités vendeur seront accessibles après validation de votre boutique.</p>
        <p><Link href="/seller/apply">Demander à devenir vendeur</Link></p>
        <form action={signOut}><button className="secondary-button">Se déconnecter</button></form>
      </section>
    </main>
  );
}
