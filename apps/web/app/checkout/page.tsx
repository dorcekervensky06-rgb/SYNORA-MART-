import Link from "next/link";
import { redirect } from "next/navigation";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { placeOrder } from "./actions";

export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<{ error?: string }> };

export default async function CheckoutPage({ searchParams }: Props) {
  const params = await searchParams;
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) redirect("/auth/sign-in");
  const sql = neon(process.env.DATABASE_URL);
  const [cart, zones, commission] = await Promise.all([
    sql`
      SELECT ci.id, ci.quantity, pr.title, pr.price_gdes, s.name AS store_name
      FROM public.carts c
      JOIN public.profiles p ON p.id = c.buyer_profile_id
      JOIN public.cart_items ci ON ci.cart_id = c.id
      JOIN public.products pr ON pr.id = ci.product_id
      JOIN public.stores s ON s.id = pr.store_id
      WHERE p.auth_user_id = ${data.user.id}
    `,
    sql`SELECT id, name, department, city, fee_gdes FROM public.delivery_zones WHERE active = true ORDER BY department, city`,
    sql`SELECT numeric_value FROM public.platform_settings WHERE setting_key = 'commission_rate_percent' LIMIT 1`
  ]);
  const subtotal = cart.reduce((sum, item) => sum + Number(item.price_gdes) * Number(item.quantity), 0);
  const rate = commission[0]?.numeric_value;
  const ready = cart.length > 0 && zones.length > 0 && rate !== null && rate !== undefined;
  return (
    <main className="auth-shell">
      <section className="auth-card seller-catalog">
        <Link className="brand" href="/">SYNORA Mart</Link>
        <p className="eyebrow">FINALISER VOTRE ACHAT</p>
        <h1>Livraison et paiement</h1>
        {params.error === "unavailable" ? <p className="form-error">Commande impossible : vérifiez le stock, la zone de livraison et les paramètres commerciaux.</p> : null}
        {params.error === "invalid" ? <p className="form-error">Vérifiez les informations de livraison et le mode de paiement.</p> : null}
        {cart.length === 0 ? <p className="muted">Votre panier est vide. <Link href="/boutique">Retourner à la boutique</Link></p> : <>
          <article className="account-details">
            <h2>Résumé du panier</h2>
            {cart.map((item) => <p key={String(item.id)}>{String(item.title)} × {String(item.quantity)} · {String(item.store_name)}</p>)}
            <p><strong>Sous-total produits : {subtotal.toLocaleString("fr-FR")} GDS</strong></p>
          </article>
          {!ready ? <p className="form-error">La commande n'est pas encore activée. L'administrateur doit configurer le taux de commission et au moins une zone de livraison avec ses frais.</p> : <>
            <form action={placeOrder} className="auth-form">
              <h2>Adresse de livraison</h2>
              <label>Nom du destinataire<input name="recipientName" required maxLength={120} defaultValue={data.user.name} /></label>
              <label>Téléphone<input name="phone" type="tel" required minLength={7} maxLength={40} /></label>
              <label>Zone de livraison<select name="zoneId" required defaultValue="">
                <option value="" disabled>Choisir une zone</option>
                {zones.map((zone) => <option key={String(zone.id)} value={String(zone.id)}>{String(zone.name)} — {Number(zone.fee_gdes).toLocaleString("fr-FR")} GDS</option>)}
              </select></label>
              <label>Adresse complète<input name="streetAddress" required minLength={5} maxLength={300} placeholder="Rue, numéro, quartier, repère…" /></label>
              <label>Instructions (facultatif)<textarea name="instructions" rows={3} maxLength={500} /></label>
              <h2>Mode de paiement</h2>
              <label className="payment-option"><input type="radio" name="paymentMethod" value="cash_on_delivery" defaultChecked /> Paiement à la livraison</label>
              <label className="payment-option"><input type="radio" name="paymentMethod" value="moncash" /> MonCash — preuve de transfert requise</label>
              <label className="payment-option"><input type="radio" name="paymentMethod" value="natcash" /> NatCash — preuve de transfert requise</label>
              <p className="muted">Si plusieurs boutiques sont concernées, une commande distincte est créée par boutique. Les frais de livraison de la zone ne sont facturés qu'une seule fois pour l'ensemble du panier.</p>
              <button className="primary-button">Confirmer la commande</button>
            </form>
          </>}
        </>}
        <p className="muted"><Link href="/panier">← Retour au panier</Link></p>
      </section>
    </main>
  );
}
