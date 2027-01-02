import Link from "next/link";
import { notFound } from "next/navigation";
import { neon } from "@neondatabase/serverless";
import { addProductToCart } from "./actions";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ productId: string }> };

export default async function ProductDetailPage({ params }: Props) {
  const { productId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(productId) || !process.env.DATABASE_URL) notFound();
  const sql = neon(process.env.DATABASE_URL);
  const products = await sql`
    SELECT pr.id, pr.title, pr.description, pr.price_gdes, s.id AS store_id, s.seller_code, s.city,
           c.name_fr AS category_name
    FROM public.products pr
    JOIN public.stores s ON s.id = pr.store_id AND s.status = 'approved'::public.store_status
    LEFT JOIN public.categories c ON c.id = pr.category_id
    WHERE pr.id = ${productId} AND pr.status = 'published'::public.product_status
    LIMIT 1
  `;
  if (!products[0]) notFound();
  const [images, variants] = await Promise.all([
    sql`SELECT id, storage_key, alt_text FROM public.product_images WHERE product_id = ${productId} ORDER BY sort_order LIMIT 3`,
    sql`SELECT id, sku, color, size, stock_quantity FROM public.product_variants WHERE product_id = ${productId} ORDER BY color, size LIMIT 100`
  ]);
  const endpoint = process.env.AWS_ENDPOINT_URL_S3?.replace(/\/$/, "");
  return (
    <main className="market-shell">
      <header className="market-header"><Link className="home-brand" href="/">SYNORA Mart</Link><nav><Link href="/boutique">Boutique</Link><Link href="/panier">Mon panier</Link><Link href="/account">Mon compte</Link></nav></header>
      <section className="detail-layout">
        <div className="detail-gallery">
          {images.map((image) => endpoint ? <img key={String(image.id)} src={`${endpoint}/product-images/${String(image.storage_key)}`} alt={String(image.alt_text ?? products[0].title)} /> : null)}
        </div>
        <div className="detail-info">
          <p className="product-category">{String(products[0].category_name ?? "Autres produits")}</p>
          <h1>{String(products[0].title)}</h1>
          <p className="detail-price">{Number(products[0].price_gdes).toLocaleString("fr-FR")} GDS</p>
          <p className="muted">Vendeur : {String(products[0].seller_code)} · {String(products[0].city)}</p>
          <p className="detail-description">{String(products[0].description ?? "Aucune description disponible.")}</p>
          <p><Link className="primary-button" href={`/espace-services?storeId=${String(products[0].store_id)}&mode=chat`}>Discuter avec le vendeur / la vendeuse</Link></p>
          <form action={addProductToCart} className="auth-form">
            <input type="hidden" name="productId" value={productId} />
            <label>Variante
              <select name="variantId" required>
                {variants.map((variant) => <option key={String(variant.id)} value={String(variant.id)} disabled={Number(variant.stock_quantity) < 1}>
                  {[variant.color, variant.size, variant.sku].filter(Boolean).join(" · ") || "Standard"} — {Number(variant.stock_quantity)} en stock
                </option>)}
              </select>
            </label>
            <label>Quantité<input name="quantity" type="number" min="1" max="50" defaultValue="1" required /></label>
            <button className="primary-button" disabled={variants.every((variant) => Number(variant.stock_quantity) < 1)}>Ajouter au panier</button>
          </form>
          <p className="muted"><Link href="/boutique">← Retour à la boutique</Link></p>
        </div>
      </section>
    </main>
  );
}
