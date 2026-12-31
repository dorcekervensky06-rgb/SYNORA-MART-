import Link from "next/link";
import { redirect } from "next/navigation";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { archiveSellerProduct, createSellerProduct } from "./actions";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ error?: string; created?: string; archived?: string }> };

export default async function SellerProductsPage({ searchParams }: Props) {
  const params = await searchParams;
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) redirect("/auth/sign-in");
  const sql = neon(process.env.DATABASE_URL);
  const stores = await sql`
    SELECT p.id AS profile_id, s.id AS store_id, s.name, s.city
    FROM public.profiles p
    JOIN public.user_roles r ON r.profile_id = p.id AND r.role = 'seller'::public.account_role
    JOIN public.stores s ON s.owner_profile_id = p.id AND s.status = 'approved'::public.store_status
    WHERE p.auth_user_id = ${data.user.id}
    ORDER BY s.created_at ASC LIMIT 1
  `;
  if (!stores[0]) redirect("/account");
  const storeId = String(stores[0].store_id);
  const products = await sql`
    SELECT pr.id, pr.title, pr.price_gdes, pr.status, pr.created_at,
           COALESCE(SUM(v.stock_quantity), 0)::int AS stock
    FROM public.products pr
    LEFT JOIN public.product_variants v ON v.product_id = pr.id
    WHERE pr.store_id = ${storeId}
    GROUP BY pr.id
    ORDER BY pr.created_at DESC LIMIT 100
  `;

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <Link className="brand" href="/">SYNORA Mart</Link>
        <p className="eyebrow">ESPACE VENDEUR</p>
        <h1>Catalogue de produits</h1>
        <p className="muted">{String(stores[0].name)} • {String(stores[0].city)}</p>
        {params.error ? <p role="alert" className="form-error">Les informations saisies sont invalides ou l'opération n'a pas abouti.</p> : null}
        {params.created ? <p className="muted">Produit enregistré en brouillon.</p> : null}
        {params.archived ? <p className="muted">Produit archivé.</p> : null}
        <form action={createSellerProduct} className="auth-form">
          <h2>Ajouter un produit</h2>
          <label>Nom du produit<input name="title" required minLength={3} maxLength={160} /></label>
          <label>Description<textarea name="description" rows={4} maxLength={3000} /></label>
          <label>Prix (GDS)<input name="price" type="number" min="0.01" step="0.01" required /></label>
          <label>Stock initial<input name="stock" type="number" min="0" max="1000000" step="1" defaultValue="0" required /></label>
          <button className="primary-button">Enregistrer en brouillon</button>
        </form>
        <h2>Mes produits</h2>
        {products.length === 0 ? <p className="muted">Aucun produit pour le moment.</p> : products.map((item) => (
          <article className="account-details" key={String(item.id)}>
            <h3>{String(item.title)}</h3>
            <p><strong>Prix :</strong> {Number(item.price_gdes).toLocaleString("fr-FR")} GDS</p>
            <p><strong>Stock :</strong> {String(item.stock)} • <strong>Statut :</strong> {String(item.status)}</p>
            {item.status !== "archived" ? <form action={archiveSellerProduct}>
              <input type="hidden" name="productId" value={String(item.id)} />
              <button className="secondary-button">Archiver</button>
            </form> : null}
          </article>
        ))}
        <p className="muted"><Link href="/account">Retour au compte</Link></p>
      </section>
    </main>
  );
}
