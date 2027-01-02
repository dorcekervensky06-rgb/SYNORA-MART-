import Link from "next/link";
import { Suspense } from "react";
import { auth } from "@/lib/auth/server";

async function AccountLinks() {
  const { data } = await auth.getSession();
  if (data?.user) return <Link className="home-link" href="/account">Mon compte</Link>;
  return <><Link className="home-link" href="/auth/sign-in">Se connecter</Link><Link className="home-button" href="/auth/sign-up">Créer un compte</Link></>;
}

export default function HomePage() {
  return (
    <main>
      <header className="home-header">
        <Link className="home-brand" href="/">SYNORA Mart</Link>
        <nav className="home-nav"><Link href="/boutique">Boutique</Link><Link href="/panier">Mon panier</Link><Link href="/espace-services">Services</Link><Suspense fallback={<span>Chargement…</span>}><AccountLinks /></Suspense></nav>
      </header>
      <section className="home-hero">
        <p className="eyebrow">ACHETER · VENDRE · GRANDIR</p>
        <h1>Le commerce haïtien, réuni au même endroit.</h1>
        <p className="home-copy">Découvrez des boutiques, comparez les produits et échangez directement avec les vendeurs.</p>
        <div className="home-actions"><Link className="home-button" href="/boutique">Découvrir la boutique</Link><Link className="home-link" href="/auth/sign-up">Rejoindre SYNORA Mart</Link></div>
        <p className="home-note">SYNORA Mart est en cours de développement. Les commandes en ligne seront activées après validation des paiements et de la livraison.</p>
      </section>
    </main>
  );
}
