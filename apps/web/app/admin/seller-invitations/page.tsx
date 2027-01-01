import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { createSellerInvitation, revokeSellerInvitation } from "./actions";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ created?: string; error?: string; revoked?: string }> };

export default async function SellerInvitationsPage({ searchParams }: Props) {
  const params = await searchParams;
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

  const invitations = await sql`
    SELECT id, email, store_name, city, product_type, expires_at, accepted_at, revoked_at, created_at
    FROM public.seller_invitations
    ORDER BY created_at DESC LIMIT 50
  `;
  const cookieStore = await cookies();
  const flashToken = params.created === "1"
    ? cookieStore.get("synora_mart_invitation_flash")?.value
    : undefined;
  const invitationUrl = flashToken && /^[A-Za-z0-9_-]{40,60}$/.test(flashToken)
    ? `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/vendeur/accepter#token=${encodeURIComponent(flashToken)}`
    : null;

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <Link className="brand" href="/">SYNORA Mart</Link>
        <p className="eyebrow">ADMINISTRATION • VENDEURS</p>
        <h1>Inviter un commerçant</h1>
        <p className="muted">Les invitations sont privées, valables 7 jours et utilisables une seule fois. Aucun compte vendeur n'est créé avant validation de la boutique.</p>
        {params.error ? <p role="alert" className="form-error">Impossible de traiter cette opération. Vérifiez les champs et réessayez.</p> : null}
        {params.revoked ? <p className="muted">Invitation révoquée.</p> : null}
        {params.created && !invitationUrl ? <p role="alert" className="form-error">L'invitation a été créée, mais le lien temporaire n'est plus disponible. Révoquez-la si nécessaire et créez-en une nouvelle.</p> : null}
        {invitationUrl ? (
          <div className="account-details">
            <h2>Invitation créée</h2>
            <p>Copiez ce lien et transmettez-le au commerçant concerné. Le jeton n'apparaît pas dans l'adresse de cette page. Aucun e-mail n'a été envoyé automatiquement.</p>
            <input readOnly value={invitationUrl} aria-label="Lien d'invitation" />
          </div>
        ) : null}
        <form action={createSellerInvitation} className="auth-form">
          <label>E-mail du commerçant<input name="email" type="email" required maxLength={254} /></label>
          <label>Nom de la boutique<input name="storeName" required minLength={2} maxLength={120} /></label>
          <label>Ville<input name="city" required minLength={2} maxLength={100} /></label>
          <label>Type de produits<input name="productType" required minLength={2} maxLength={120} placeholder="Vêtements, électronique…" /></label>
          <label>Description (facultatif)<textarea name="description" maxLength={1000} rows={3} /></label>
          <button className="primary-button">Créer l'invitation</button>
        </form>
        <h2>Invitations récentes</h2>
        {invitations.length === 0 ? <p className="muted">Aucune invitation pour le moment.</p> : invitations.map((item) => {
          const status = item.accepted_at ? "Acceptée" : item.revoked_at ? "Révoquée" : new Date(String(item.expires_at)) < new Date() ? "Expirée" : "En attente";
          return <article className="account-details" key={String(item.id)}>
            <h3>{String(item.store_name)}</h3>
            <p>{String(item.email)} • {String(item.city)} • {status}</p>
            <p className="muted">Expiration : {new Date(String(item.expires_at)).toLocaleString("fr-FR")}</p>
            {!item.accepted_at && !item.revoked_at && status !== "Expirée" ? <form action={revokeSellerInvitation}>
              <input type="hidden" name="invitationId" value={String(item.id)} />
              <button className="secondary-button">Révoquer</button>
            </form> : null}
          </article>;
        })}
        <p><Link href="/admin/seller-applications">Examiner les boutiques à valider</Link></p>
        <p className="muted"><Link href="/account">Retour au compte</Link></p>
      </section>
    </main>
  );
}
