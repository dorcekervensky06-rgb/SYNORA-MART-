"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signUpWithEmail } from "./actions";

export default function SignUpPage() {
  const [state, action, pending] = useActionState(signUpWithEmail, null);
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <Link className="brand" href="/">SYNORA Mart</Link>
        <p className="eyebrow">REJOIGNEZ LE COMMERCE HAÏTIEN</p>
        <h1>Créer un compte</h1>
        <p className="muted">Un seul compte vous permettra d'acheter et, après approbation, de vendre sur SYNORA Mart.</p>
        <form action={action} className="auth-form">
          <label>Nom complet<input name="name" autoComplete="name" minLength={2} required /></label>
          <label>Adresse e-mail<input name="email" type="email" autoComplete="email" required /></label>
          <label>Téléphone (facultatif)<input name="phone" type="tel" autoComplete="tel" /></label>
          <label>Zone / commune de résidence<input name="city" autoComplete="address-level2" minLength={2} maxLength={120} placeholder="Ex. Delmas 33, Croix-des-Bouquets" required /></label>
          <label>Mot de passe<input name="password" type="password" autoComplete="new-password" minLength={8} required /></label>
          {state?.error && <p className="form-error" role="alert">{state.error}</p>}
          <button className="primary-button" disabled={pending}>{pending ? "Création en cours…" : "Créer mon compte"}</button>
        </form>
        <p className="muted center">Vous avez déjà un compte ? <Link href="/auth/sign-in">Se connecter</Link></p>
      </section>
    </main>
  );
}
