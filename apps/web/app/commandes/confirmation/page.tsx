import Link from "next/link";
import { redirect } from "next/navigation";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import PaymentProofUploader from "../payment-proof-uploader";

type Props = { searchParams: Promise<{ orders?: string }> };

export default async function OrderConfirmationPage({ searchParams }: Props) {
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) redirect("/auth/sign-in");
  const params = await searchParams;
  const requested = (params.orders ?? "").split(",").filter((value) => /^[0-9a-f-]{36}$/i.test(value));
  if (!requested.length) redirect("/account");
  const sql = neon(process.env.DATABASE_URL);
  const rows = await sql`
    SELECT o.id, o.order_number, o.total_gdes, o.status,
           pay.method, pay.status AS payment_status
    FROM public.orders o
    JOIN public.profiles p ON p.id = o.buyer_profile_id
    JOIN public.payments pay ON pay.order_id = o.id
    WHERE p.auth_user_id = ${data.user.id}
      AND o.id = ANY(${requested}::uuid[])
    ORDER BY o.created_at DESC
  `;
  if (!rows.length) redirect("/account");
  return (
    <main className="auth-shell">
      <section className="auth-card seller-catalog">
        <Link className="brand" href="/">SYNORA Mart</Link>
        <p className="eyebrow">COMMANDE ENREGISTRÉE</p>
        <h1>Merci pour votre commande</h1>
        <p className="muted">Votre commande a été créée. Le vendeur doit confirmer la disponibilité et organiser la livraison.</p>
        {rows.map((order) => <article className="account-details" key={String(order.id)}>
          <h2>{String(order.order_number)}</h2>
          <p><strong>Total :</strong> {Number(order.total_gdes).toLocaleString("fr-FR")} GDS</p>
          <p><strong>Commande :</strong> {String(order.status)} · <strong>Paiement :</strong> {String(order.payment_status)}</p>
          {order.method === "moncash" || order.method === "natcash" ? <>
            <p className="muted">Mode de paiement : {order.method === "moncash" ? "MonCash" : "NatCash"}. Joignez votre preuve de transfert.</p>
            {order.payment_status === "pending" || order.payment_status === "rejected" ? <PaymentProofUploader orderId={String(order.id)} /> : <p className="muted">Une preuve a été soumise et attend sa vérification.</p>}
          </> : <p className="muted">Paiement à la livraison.</p>}
        </article>)}
        <p><Link href="/boutique">Continuer mes achats</Link></p>
        <p><Link href="/account">Mon compte</Link></p>
      </section>
    </main>
  );
}
