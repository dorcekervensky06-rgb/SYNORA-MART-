import Link from "next/link";
import { redirect } from "next/navigation";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import { submitSellerApplication } from "./actions";

export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<{ error?: string; submitted?: string }> };

export default async function SellerRegistrationPage({ searchParams }: Props) {
  const params = await searchParams;
  const { data } = await auth.getSession();
  if (!data?.user) redirect("/auth/sign-in");
  if (!process.env.DATABASE_URL) redirect("/account");

  const sql = neon(process.env.DATABASE_URL);
  const profile = await sql`
    SELECT p.id, p.email, a.status, a.admin_note, a.seller_code,
           s.seller_code AS approved_seller_code, s.id AS approved_store_id
    FROM public.profiles p
    LEFT JOIN public.seller_applications a ON a.profile_id = p.id
    LEFT JOIN public.stores s ON s.owner_profile_id = p.id AND s.status = 'approved'::public.store_status
    WHERE p.auth_user_id = ${data.user.id}
    LIMIT 1
  `;
  if (!profile[0]) redirect("/account");

  const sellerCode = profile[0].approved_seller_code ?? profile[0].seller_code;
  const isApproved = Boolean(profile[0].approved_store_id) || profile[0].status === "approved";
  const submitted = params.submitted === "1" || isApproved || profile[0].status === "pending";
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <Link className="brand" href="/">SYNORA Mart</Link>
        <p className="eyebrow">ESPACE VENDEUR</p>
        <h1>Devenir vendeur</h1>
        {submitted ? <div className="account-details">
          <h2>{isApproved ? "Demande approuvée" : "Demande en cours"}</h2>
          <p>{isApproved ? "Votre boutique est validée. Vous pouvez maintenant accéder à votre espace vendeur." : "Votre demande a été envoyée. L'équipe SYNORA Mart doit vérifier vos informations et votre pièce d'identité avant d'autoriser la vente."}</p>
          {sellerCode ? <p><strong>Votre code vendeur :</strong> {String(sellerCode)}</p> : null}
          <p><strong>Adresse e-mail :</strong> {String(profile[0].email ?? data.user.email ?? "")}</p>
          <p><strong>Statut :</strong> {isApproved ? "approved" : "pending"}</p>
          {profile[0].admin_note ? <p><strong>Note de l'administration :</strong> {String(profile[0].admin_note)}</p> : null}
        </div> : <>
          <p className="muted">L'adresse e-mail de votre compte sera utilisée. Vos informations légales et votre pièce d'identité resteront privées et accessibles uniquement aux administrateurs autorisés.</p>
          {params.error ? <p role="alert" className="form-error">
            {params.error === "storage" ? "Le stockage privé n'est pas encore configuré." : params.error === "profile" ? "Votre profil doit être synchronisé avant la demande." : "Vérifiez les champs et le format de la pièce d'identité (JPG, PNG ou PDF, 5 Mo maximum)."}
          </p> : null}
          <form action={submitSellerApplication} className="auth-form">
            <label>Nom légal<input name="lastName" required minLength={2} maxLength={100} autoComplete="family-name" /></label>
            <label>Prénom<input name="firstName" required minLength={2} maxLength={80} autoComplete="given-name" /></label>
            <label>Adresse e-mail<input value={String(profile[0].email ?? data.user.email ?? "")} readOnly /></label>
            <label>Numéro de téléphone<input name="phone" required type="tel" minLength={7} maxLength={40} autoComplete="tel" /></label>
            <label>Pièce d'identité (JPG, PNG ou PDF)<input name="identityDocument" type="file" accept="image/jpeg,image/png,application/pdf" required /></label>
            <label>Zone / Ville<input name="zone" required minLength={2} maxLength={120} /></label>
            <label>Nom commercial de la boutique<input name="storeName" required minLength={2} maxLength={120} /></label>
            <label>Type de produits vendus<input name="productType" required minLength={2} maxLength={120} /></label>
            <label>Description (facultatif)<textarea name="description" rows={3} maxLength={1000} /></label>
            <button className="primary-button">Envoyer pour vérification</button>
          </form>
        </>}
        <p className="muted"><Link href="/account">Retour au compte</Link></p>
      </section>
    </main>
  );
}
