import Link from "next/link";
import { redirect } from "next/navigation";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { reviewProduct } from "./actions";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) redirect("/auth/sign-in");
  const sql = neon(process.env.DATABASE_URL);
  const admins = await sql`
    SELECT p.id FROM public.profiles p
    JOIN public.user_roles r ON r.profile_id = p.id
    WHERE p.auth_user_id = ${data.user.id}
      AND r.role = 'administrator'::public.account_role LIMIT 1
  `;
  if (!admins[0]) redirect("/account");
  const products = await sql`
    SELECT pr.id, pr.title, pr.price_gdes, pr.created_at,
           s.name AS store_name, s.city,
           (SELECT count(*)::int FROM public.product_images pi WHERE pi.product_id = pr.id) AS image_count
    FROM public.products pr
    JOIN public.stores s ON s.id = pr.store_id
    WHERE pr.status = 'draft'::public.product_status
    ORDER BY pr.created_at ASC LIMIT 100
  `;
  return (
    <main className="auth-shell">
      <section className="auth-card seller-catalog">
        <Link className="brand" href="/">SYNORA Mart</Link>
        <p className="eyebrow">ADMINISTRATION</p>
        <h1>Modération des produits</h1>
        <p className="muted">Vérifiez la conformité des fiches et des photos avant leur publication.</p>
        {products.length === 0 ? <p className="muted">Aucun produit en attente de validation.</p> : products.map((item) => (
          <article className="account-details" key={String(item.id)}>
            <h2>{String(item.title)}</h2>
            <p>{String(item.store_name)} · {String(item.city)}</p>
            <p>{Number(item.price_gdes).toLocaleString("fr-FR")} GDS · {String(item.image_count)} photo(s)</p>
            <div className="admin-actions">
              <form action={reviewProduct}><input type="hidden" name="productId" value={String(item.id)} /><input type="hidden" name="decision" value="publish" /><button className="primary-button" disabled={Number(item.image_count) < 1}>Approuver</button></form>
              <form action={reviewProduct}><input type="hidden" name="productId" value={String(item.id)} /><input type="hidden" name="decision" value="reject" /><button className="secondary-button">Refuser</button></form>
            </div>
          </article>
        ))}
        <p><Link href="/admin/seller-invitations">Invitations vendeurs</Link></p>
        <p><Link href="/admin/seller-applications">Validation des boutiques</Link></p>
        <p className="muted"><Link href="/account">Retour au compte</Link></p>
      </section>
    </main>
  );
}
