import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";

type Props = { searchParams: Promise<{ orders?: string }> };

export default async function OrderConfirmationPage({ searchParams }: Props) {
  const { data } = await auth.getSession();
  if (!data?.user) redirect("/auth/sign-in");
  const params = await searchParams;
  const orderNumbers = (params.orders ?? "").split(",").filter((value) => /^SM-[A-F0-9]{12}$/.test(value));
  if (!orderNumbers.length) redirect("/account");
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <Link className="brand" href="/">SYNORA Mart</Link>
        <p className="eyebrow">COMMANDE ENREGISTRÉE</p>
        <h1>Merci pour votre commande</h1>
        <p className="muted">Votre commande a été créée. Le vendeur doit confirmer la disponibilité et organiser la livraison. Le paiement reste en attente de confirmation.</p>
        <div className="account-details">
          <h2>Référence(s) de commande</h2>
          {orderNumbers.map((number) => <p key={number}><strong>{number}</strong></p>)}
        </div>
        <p><Link href="/boutique">Continuer mes achats</Link></p>
        <p><Link href="/account">Mon compte</Link></p>
      </section>
    </main>
  );
}
