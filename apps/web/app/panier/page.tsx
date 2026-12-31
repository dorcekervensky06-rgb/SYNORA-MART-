import Link from "next/link";
import { redirect } from "next/navigation";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { removeCartItem, updateCartQuantity } from "./actions";

export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<{ error?: string; added?: string; removed?: string; updated?: string }> };

export default async function CartPage({ searchParams }: Props) {
  const params = await searchParams;
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) redirect("/auth/sign-in");
  const sql = neon(process.env.DATABASE_URL);
  const rows = await sql`
    SELECT ci.id, ci.quantity, pr.id AS product_id, pr.title, pr.price_gdes,
           pv.color, pv.size, pv.stock_quantity, s.name AS store_name
    FROM public.carts c
    JOIN public.profiles p ON p.id = c.buyer_profile_id
    JOIN public.cart_items ci ON ci.cart_id = c.id
    JOIN public.products pr ON pr.id = ci.product_id
    JOIN public.product_variants pv ON pv.id = ci.variant_id
    JOIN public.stores s ON s.id = pr.store_id
    WHERE p.auth_user_id = ${data.user.id}
    ORDER BY ci.created_at DESC
  `;
  const total = rows.reduce((sum, item) => sum + Number(item.price_gdes) * Number(item.quantity), 0);
  return (
    <main className="market-shell">
      <header className="market-header"><Link className="home-brand" href="/">SYNORA Mart</Link><nav><Link href="/boutique">Continuer mes achats</Link><Link href="/account">Mon compte</Link></nav></header>
      <section className="market-content cart-content">
        <p className="eyebrow">VOTRE SÉLECTION</p><h1>Mon panier</h1>
        {params.error === "stock" ? <p className="form-error">La quantité demandée dépasse le stock disponible.</p> : null}
        {params.error === "invalid" ? <p className="form-error">La demande est invalide.</p> : null}
        {params.added ? <p className="muted">Produit ajouté au panier.</p> : null}
        {params.removed ? <p className="muted">Produit retiré du panier.</p> : null}
        {params.updated ? <p className="muted">Panier mis à jour.</p> : null}
        {rows.length === 0 ? <p className="muted">Votre panier est vide. <Link href="/boutique">Découvrir les produits</Link></p> : rows.map((item) => (
          <article className="cart-item" key={String(item.id)}>
            <div><h2>{String(item.title)}</h2><p className="muted">{String(item.store_name)} · {[item.color, item.size].filter(Boolean).join(" · ") || "Standard"}</p>
            <strong>{Number(item.price_gdes).toLocaleString("fr-FR")} GDS</strong></div>
            <form action={updateCartQuantity} className="cart-quantity">
              <input type="hidden" name="itemId" value={String(item.id)} />
              <input type="number" name="quantity" min="1" max={Math.min(50, Number(item.stock_quantity))} defaultValue={Number(item.quantity)} />
              <button className="secondary-button">Mettre à jour</button>
            </form>
            <form action={removeCartItem}><input type="hidden" name="itemId" value={String(item.id)} /><button className="text-button">Retirer</button></form>
          </article>
        ))}
        {rows.length > 0 ? <div className="cart-total"><strong>Total provisoire</strong><strong>{total.toLocaleString("fr-FR")} GDS</strong><p className="muted">Les frais de livraison seront calculés à la commande.</p><button className="primary-button" disabled>Passer à la commande — bientôt disponible</button></div> : null}
      </section>
    </main>
  );
}
