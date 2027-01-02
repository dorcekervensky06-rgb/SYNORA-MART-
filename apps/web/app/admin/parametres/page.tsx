import Link from "next/link";
import { redirect } from "next/navigation";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { saveDeliveryZone, toggleDeliveryZone, updateCommissionRate } from "./actions";

export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<{ error?: string; updated?: string }> };

export default async function AdminSettingsPage({ searchParams }: Props) {
  const params = await searchParams;
  const { data } = await auth.getSession();
  if (!data?.user || !process.env.DATABASE_URL) redirect("/auth/sign-in");
  const sql = neon(process.env.DATABASE_URL);
  const admins = await sql`
    SELECT p.id FROM public.profiles p JOIN public.user_roles r ON r.profile_id = p.id
    WHERE p.auth_user_id = ${data.user.id}
      AND r.role = 'administrator'::public.account_role LIMIT 1
  `;
  if (!admins[0]) redirect("/account");
  const [setting, zones] = await Promise.all([
    sql`SELECT numeric_value FROM public.platform_settings WHERE setting_key = 'commission_rate_percent' LIMIT 1`,
    sql`SELECT id, name, department, city, fee_gdes, active FROM public.delivery_zones ORDER BY department, city`
  ]);
  const rate = setting[0]?.numeric_value;
  return (
    <main className="auth-shell">
      <section className="auth-card seller-catalog">
        <Link className="brand" href="/">SYNORA Mart</Link>
        <p className="eyebrow">ADMINISTRATION</p>
        <h1>Paramètres commerciaux</h1>
        {params.error ? <p className="form-error">Vérifiez les valeurs saisies.</p> : null}
        {params.updated ? <p className="muted">Paramètre enregistré.</p> : null}
        <article className="account-details">
          <h2>Commission de la plateforme</h2>
          <p className="muted">Ce taux sera appliqué au sous-total des ventes hors livraison. Aucun taux n'est présélectionné : la commande restera désactivée tant qu'il n'est pas défini.</p>
          <form action={updateCommissionRate} className="auth-form">
            <label>Taux de commission (%)<input name="commissionRate" type="number" min="0" max="100" step="0.01" defaultValue={rate == null ? "" : String(rate)} placeholder="À définir par l'administrateur" required /></label>
            <button className="primary-button">Enregistrer le taux</button>
          </form>
        </article>
        <article className="account-details">
          <h2>Zones de livraison</h2>
          <p className="muted">Les frais sont configurés par zone et ne sont pas inventés par le système.</p>
          <form action={saveDeliveryZone} className="auth-form">
            <label>Nom de la zone<input name="name" required maxLength={120} placeholder="Ex. Delmas centre" /></label>
            <label>Département<input name="department" required maxLength={100} defaultValue="Ouest" /></label>
            <label>Ville / commune<input name="city" required maxLength={100} /></label>
            <label>Frais de livraison (GDS)<input name="fee" type="number" min="0" step="0.01" required /></label>
            <button className="primary-button">Ajouter la zone</button>
          </form>
          {zones.map((zone) => <div className="zone-row" key={String(zone.id)}>
            <div><strong>{String(zone.name)}</strong><p className="muted">{String(zone.city)}, {String(zone.department)} · {Number(zone.fee_gdes).toLocaleString("fr-FR")} GDS · {zone.active ? "Active" : "Inactive"}</p></div>
            <form action={toggleDeliveryZone}>
              <input type="hidden" name="zoneId" value={String(zone.id)} />
              <input type="hidden" name="active" value={zone.active ? "false" : "true"} />
              <button className="secondary-button">{zone.active ? "Désactiver" : "Activer"}</button>
            </form>
          </div>)}
        </article>
        <p><Link href="/admin/produits">Modération des produits</Link></p>
        <p><Link href="/admin/ai-knowledge">Administration de SYNORA Mart AI — base de connaissances</Link></p>
        <p className="muted"><Link href="/account">Retour au compte</Link></p>
      </section>
    </main>
  );
}
