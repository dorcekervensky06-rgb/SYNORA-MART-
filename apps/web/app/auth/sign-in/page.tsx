"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signInWithEmail } from "../sign-up/actions";

export default function SignInPage() {
  const [state, action, pending] = useActionState(signInWithEmail, null);
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <Link className="brand" href="/">SYNORA Mart</Link>
        <p className="eyebrow">HEUREUX DE VOUS REVOIR</p>
        <h1>Connexion</h1>
        <form action={action} className="auth-form">
          <label>Adresse e-mail<input name="email" type="email" autoComplete="email" required /></label>
          <label>Mot de passe<input name="password" type="password" autoComplete="current-password" required /></label>
          {state?.error && <p className="form-error" role="alert">{state.error}</p>}
          <button className="primary-button" disabled={pending}>{pending ? "Connexion…" : "Se connecter"}</button>
        </form>
        <p className="muted center">Nouveau sur SYNORA Mart ? <Link href="/auth/sign-up">Créer un compte</Link></p>
      </section>
    </main>
  );
}
