import Link from "next/link";
import { redirect } from "next/navigation";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { archiveSellerProduct, createSellerProduct, publishSellerProduct } from "./actions";
import ProductImageManager from "./product-image-manager";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ error?: string; created?: string; archived?: string; published?: string }> };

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
  const [products, categories] = await Promise.all([
    sql`
      SELECT pr.id, pr.title, pr.price_gdes, pr.status, pr.created_at,
             COALESCE((SELECT SUM(v.stock_quantity) FROM public.product_variants v WHERE v.product_id = pr.id), 0)::int AS stock,
             COALESCE((SELECT json_agg(json_build_object('id', pi.id, 'storage_key', pi.storage_key, 'alt_text', pi.alt_text) ORDER BY pi.sort_order)
                       FROM public.product_images pi WHERE pi.product_id = pr.id), '[]'::json) AS images
      FROM public.products pr
      WHERE pr.store_id = ${storeId}
      ORDER BY pr.created_at DESC LIMIT 100
    `,
    sql`SELECT id, name_fr FROM public.categories WHERE active = true ORDER BY sort_order, name_fr`
  ]);
  const endpoint = process.env.AWS_ENDPOINT_URL_S3?.replace(/\/$/, "");
  const bucket = "product-images";

  return (
    <main className="auth-shell">
      <section className="auth-card seller-catalog">
        <Link className="brand" href="/">SYNORA Mart</Link>
        <p className="eyebrow">ESPACE VENDEUR</p>
        <h1>Catalogue de produits</h1>
        <p className="muted">{String(stores[0].name)} • {String(stores[0].city)}</p>
        {params.error === "publish" ? <p role="alert" className="form-error">Ajoutez au moins une photo avant de publier le produit.</p> : null}
        {params.error && params.error !== "publish" ? <p role="alert" className="form-error">Les informations saisies sont invalides ou l'opération n'a pas abouti.</p> : null}
        {params.created ? <p className="muted">Produit enregistré en brouillon. Vous pouvez maintenant ajouter ses photos.</p> : null}
        {params.archived ? <p className="muted">Produit archivé.</p> : null}
        {params.published ? <p className="muted">Produit publié.</p> : null}
        <form action={createSellerProduct} className="auth-form">
          <h2>Ajouter un produit</h2>
          <label>Nom du produit<input name="title" required minLength={3} maxLength={160} /></label>
          <label>Description<textarea name="description" rows={4} maxLength={3000} /></label>
          <label>Catégorie
            <select name="categoryId" defaultValue="">
              <option value="">Choisir une catégorie</option>
              {categories.map((category) => <option key={String(category.id)} value={String(category.id)}>{String(category.name_fr)}</option>)}
            </select>
          </label>
          <label>Prix (GDS)<input name="price" type="number" min="0.01" step="0.01" required /></label>
          <div className="variant-fields">
            <label>Référence / SKU<input name="sku" maxLength={80} placeholder="Facultatif" /></label>
            <label>Couleur<input name="color" maxLength={60} placeholder="Facultatif" /></label>
            <label>Taille<input name="size" maxLength={60} placeholder="Facultatif" /></label>
            <label>Stock initial<input name="stock" type="number" min="0" max="1000000" step="1" defaultValue="0" required /></label>
          </div>
          <button className="primary-button">Enregistrer en brouillon</button>
        </form>
        <h2>Mes produits</h2>
        {products.length === 0 ? <p className="muted">Aucun produit pour le moment.</p> : products.map((item) => {
          const imageItems = Array.isArray(item.images) ? item.images as { id: string; storage_key: string; alt_text: string | null }[] : [];
          const initialImages = endpoint ? imageItems.map((image) => ({
            id: String(image.id),
            url: `${endpoint}/${bucket}/${String(image.storage_key)}`,
            alt: image.alt_text,
          })) : [];
          return (
            <article className="account-details product-card" key={String(item.id)}>
              <h3>{String(item.title)}</h3>
              <p><strong>Prix :</strong> {Number(item.price_gdes).toLocaleString("fr-FR")} GDS</p>
              <p><strong>Stock :</strong> {String(item.stock)} • <strong>Statut :</strong> {String(item.status)}</p>
              <p><Link href={`/vendeur/produits/${String(item.id)}`}>Modifier le produit et ses variantes</Link></p>
              <ProductImageManager productId={String(item.id)} initialImages={initialImages} />
              {item.status === "draft" ? <form action={publishSellerProduct}>
                <input type="hidden" name="productId" value={String(item.id)} />
                <button className="primary-button">Publier le produit</button>
              </form> : null}
              {item.status !== "archived" ? <form action={archiveSellerProduct}>
                <input type="hidden" name="productId" value={String(item.id)} />
                <button className="secondary-button">Archiver</button>
              </form> : null}
            </article>
          );
        })}
        <p className="muted"><Link href="/account">Retour au compte</Link></p>
      </section>
    </main>
  );
}
