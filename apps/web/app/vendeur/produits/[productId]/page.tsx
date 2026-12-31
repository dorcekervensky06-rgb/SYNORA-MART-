import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { addProductVariant, updateSellerProduct, updateVariantStock } from "./actions";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ productId: string }>; searchParams: Promise<{ error?: string; updated?: string; variantAdded?: string; stockUpdated?: string }> };

export default async function EditSellerProductPage({ params, searchParams }: Props) {
  const { productId } = await params;
  const query = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(productId) || !process.env.DATABASE_URL) notFound();
  const { data } = await auth.getSession();
  if (!data?.user) redirect("/auth/sign-in");
  const sql = neon(process.env.DATABASE_URL);
  const products = await sql`
    SELECT pr.id, pr.title, pr.description, pr.price_gdes, pr.category_id, pr.status
    FROM public.products pr
    JOIN public.stores s ON s.id = pr.store_id AND s.status = 'approved'::public.store_status
    JOIN public.profiles p ON p.id = s.owner_profile_id
    JOIN public.user_roles r ON r.profile_id = p.id AND r.role = 'seller'::public.account_role
    WHERE pr.id = ${productId} AND p.auth_user_id = ${data.user.id}
    LIMIT 1
  `;
  if (!products[0]) notFound();
  const [categories, variants] = await Promise.all([
    sql`SELECT id, name_fr FROM public.categories WHERE active = true ORDER BY sort_order, name_fr`,
    sql`SELECT id, sku, color, size, stock_quantity FROM public.product_variants WHERE product_id = ${productId} ORDER BY color, size`
  ]);
  return (
    <main className="auth-shell">
      <section className="auth-card seller-catalog">
        <Link className="brand" href="/">SYNORA Mart</Link>
        <p className="eyebrow">ESPACE VENDEUR</p>
        <h1>Modifier le produit</h1>
        {query.error ? <p className="form-error">Vérifiez les informations. Le SKU doit être unique dans ce produit.</p> : null}
        {query.updated || query.variantAdded || query.stockUpdated ? <p className="muted">Modification enregistrée.</p> : null}
        <form action={updateSellerProduct} className="auth-form">
          <input type="hidden" name="productId" value={productId} />
          <label>Nom du produit<input name="title" defaultValue={String(products[0].title)} required minLength={3} maxLength={160} /></label>
          <label>Description<textarea name="description" rows={4} defaultValue={String(products[0].description ?? "")} maxLength={3000} /></label>
          <label>Catégorie<select name="categoryId" defaultValue={String(products[0].category_id ?? "")}>
            <option value="">Sans catégorie</option>
            {categories.map((c) => <option key={String(c.id)} value={String(c.id)}>{String(c.name_fr)}</option>)}
          </select></label>
          <label>Prix (GDS)<input name="price" type="number" min="0.01" step="0.01" defaultValue={String(products[0].price_gdes)} required /></label>
          <button className="primary-button">Enregistrer les modifications</button>
        </form>
        <h2>Variantes et stocks</h2>
        {variants.map((v) => <article className="account-details" key={String(v.id)}>
          <h3>{[v.color, v.size, v.sku].filter(Boolean).join(" · ") || "Standard"}</h3>
          <form action={updateVariantStock} className="auth-form">
            <input type="hidden" name="productId" value={productId} />
            <input type="hidden" name="variantId" value={String(v.id)} />
            <label>Stock<input name="stock" type="number" min="0" max="1000000" defaultValue={Number(v.stock_quantity)} required /></label>
            <button className="secondary-button">Mettre à jour le stock</button>
          </form>
        </article>)}
        <form action={addProductVariant} className="auth-form">
          <h2>Ajouter une variante</h2>
          <input type="hidden" name="productId" value={productId} />
          <label>SKU / Référence<input name="sku" maxLength={80} /></label>
          <label>Couleur<input name="color" maxLength={60} /></label>
          <label>Taille<input name="size" maxLength={60} /></label>
          <label>Stock<input name="stock" type="number" min="0" max="1000000" defaultValue="0" required /></label>
          <button className="primary-button">Ajouter la variante</button>
        </form>
        <p className="muted"><Link href="/vendeur/produits">← Retour au catalogue</Link></p>
      </section>
    </main>
  );
}
