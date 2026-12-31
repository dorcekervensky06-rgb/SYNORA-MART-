import Link from "next/link";
import { Suspense } from "react";
import { auth } from "@/lib/auth/server";

async function AccountLinks() {
  const { data } = await auth.getSession();
  if (data?.user) return <Link className="home-button" href="/account">Mon compte</Link>;
  return <div className="home-actions"><Link className="home-button" href="/auth/sign-up">Créer un compte</Link><Link className="home-link" href="/auth/sign-in">Se connecter</Link></div>;
}

export default function HomePage() {
  return (
    <main>
      <header className="home-header">
        <Link className="home-brand" href="/">SYNORA Mart</Link>
        <span>La marketplace haïtienne</span>
        <Suspense fallback={<span>Chargement…</span>}><AccountLinks /></Suspense>
      </header>
      <section className="home-hero">
        <p className="eyebrow">ACHETER · VENDRE · GRANDIR</p>
        <h1>Le commerce haïtien, réuni au même endroit.</h1>
        <p className="home-copy">Découvrez des boutiques, comparez les produits et échangez directement avec les vendeurs.</p>
        <Suspense fallback={<span>Chargement…</span>}><AccountLinks /></Suspense>
        <p className="home-note">SYNORA Mart est en cours de développement.</p>
      </section>
    </main>
  );
}
