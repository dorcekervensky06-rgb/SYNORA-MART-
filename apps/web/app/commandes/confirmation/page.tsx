import Link from "next/link";
import { redirect } from "next/navigation";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";

type Props = { searchParams: Promise<{ orders?: string }> };

export default async function OrderConfirmationPage({ searchParams }: Props) {
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) redirect("/auth/sign-in");
  const params = await searchParams;
  const requested = (params.orders ?? "").split(",").filter((value) => /^SM-[A-F0-9]{12}$/.test(value));
  if (!requested.length) redirect("/account");
  const sql = neon(process.env.DATABASE_URL);
  const rows = await sql`
    SELECT o.order_number, o.total_gdes, o.status
    FROM public.orders o
    JOIN public.profiles p ON p.id = o.buyer_profile_id
    WHERE p.auth_user_id = ${data.user.id}
      AND o.order_number = ANY(${requested}::text[])
    ORDER BY o.created_at DESC
  `;
  if (!rows.length) redirect("/account");
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <Link className="brand" href="/">SYNORA Mart</Link>
        <p className="eyebrow">COMMANDE ENREGISTRÉE</p>
        <h1>Merci pour votre commande</h1>
        <p className="muted">Votre commande a été créée. Le vendeur doit confirmer la disponibilité et organiser la livraison. Le paiement reste en attente de confirmation.</p>
        <div className="account-details">
          <h2>Référence(s) de commande</h2>
          {rows.map((order) => <p key={String(order.order_number)}><strong>{String(order.order_number)}</strong> · {Number(order.total_gdes).toLocaleString("fr-FR")} GDS · {String(order.status)}</p>)}
        </div>
        <p><Link href="/boutique">Continuer mes achats</Link></p>
        <p><Link href="/account">Mon compte</Link></p>
      </section>
    </main>
  );
}
