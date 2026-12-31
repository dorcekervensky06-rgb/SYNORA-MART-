"use client";

import { useActionState } from "react";
import Link from "next/link";
import { submitSellerApplication } from "./actions";

export default function SellerApplyPage() {
  const [state, action, pending] = useActionState(submitSellerApplication, null);
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <Link className="brand" href="/">SYNORA Mart</Link>
        <p className="eyebrow">ESPACE VENDEUR</p>
        <h1>Demander à vendre</h1>
        <p className="muted">Présentez votre boutique. Notre équipe examinera votre demande avant d'activer vos outils vendeur. La demande ne donne pas automatiquement accès à la vente.</p>
        <form action={action} className="auth-form">
          <label>Nom de la boutique<input name="storeName" minLength={2} required /></label>
          <label>Ville<input name="city" minLength={2} required /></label>
          <label>Type de produits<input name="productType" placeholder="Ex. vêtements, électronique, cosmétiques" required /></label>
          <label>Présentation de la boutique<textarea name="description" rows={4} maxLength={1200} /></label>
          {state?.error && <p className="form-error" role="alert">{state.error}</p>}
          <button className="primary-button" disabled={pending}>{pending ? "Envoi en cours…" : "Soumettre ma demande"}</button>
        </form>
        <p className="muted center"><Link href="/account">Retour à mon compte</Link></p>
      </section>
    </main>
  );
}
