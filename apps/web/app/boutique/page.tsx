import Link from "next/link";
import { neon } from "@neondatabase/serverless";

export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<{ q?: string; category?: string }> };

export default async function MarketplacePage({ searchParams }: Props) {
  const params = await searchParams;
  const q = (params.q ?? "").trim().slice(0, 80);
  const category = (params.category ?? "").trim().slice(0, 80);
  const endpoint = process.env.AWS_ENDPOINT_URL_S3?.replace(/\/$/, "");
  const sql = process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null;
  const categories = sql ? await sql`SELECT slug, name_fr FROM public.categories WHERE active = true ORDER BY sort_order, name_fr` : [];
  const products = sql ? await sql`
    SELECT pr.id, pr.title, pr.price_gdes, s.seller_code, s.city,
           c.name_fr AS category_name,
           (SELECT pi.storage_key FROM public.product_images pi WHERE pi.product_id = pr.id ORDER BY pi.sort_order LIMIT 1) AS image_key
    FROM public.products pr
    JOIN public.stores s ON s.id = pr.store_id AND s.status = 'approved'::public.store_status
    LEFT JOIN public.categories c ON c.id = pr.category_id
    WHERE pr.status = 'published'::public.product_status
      AND (${q} = '' OR pr.title ILIKE ${"%" + q + "%"} OR COALESCE(pr.description, '') ILIKE ${"%" + q + "%"})
      AND (${category} = '' OR c.slug = ${category})
    ORDER BY pr.created_at DESC LIMIT 60
  ` : [];

  return (
    <main className="market-shell">
      <header className="market-header">
        <Link className="home-brand" href="/">SYNORA Mart</Link>
        <nav><Link href="/panier">Mon panier</Link><Link href="/account">Mon compte</Link></nav>
      </header>
      <section className="market-intro">
        <p className="eyebrow">ACHETER · VENDRE · GRANDIR</p>
        <h1>Découvrez les produits</h1>
        <p className="muted">Parcourez les boutiques et trouvez ce dont vous avez besoin.</p>
      </section>
      <section className="market-content">
        <form className="market-search" action="/boutique">
          <input name="q" defaultValue={q} placeholder="Rechercher un produit…" maxLength={80} />
          <select name="category" defaultValue={category}>
            <option value="">Toutes les catégories</option>
            {categories.map((item) => <option key={String(item.slug)} value={String(item.slug)}>{String(item.name_fr)}</option>)}
          </select>
          <button className="primary-button">Rechercher</button>
        </form>
        <div className="product-grid">
          {products.length === 0 ? <p className="muted">Aucun produit publié ne correspond à votre recherche.</p> : products.map((item) => (
            <Link className="market-product-card" href={`/boutique/${String(item.id)}`} key={String(item.id)}>
              {endpoint && item.image_key ? <img src={`${endpoint}/product-images/${String(item.image_key)}`} alt={String(item.title)} /> : <div className="product-placeholder">SYNORA Mart</div>}
              <div className="market-product-info">
                <span className="product-category">{String(item.category_name ?? "Autres produits")}</span>
                <h2>{String(item.title)}</h2>
                <strong>{Number(item.price_gdes).toLocaleString("fr-FR")} GDS</strong>
                <p>Vendeur : {String(item.seller_code)} · {String(item.city)}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
