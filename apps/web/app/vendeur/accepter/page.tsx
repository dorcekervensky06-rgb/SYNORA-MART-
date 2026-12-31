import Link from "next/link";
import { auth } from "@/lib/auth/server";
import { acceptSellerInvitation } from "./actions";

type Props = { searchParams: Promise<{ token?: string; error?: string; accepted?: string }> };

export default async function AcceptSellerInvitationPage({ searchParams }: Props) {
  const params = await searchParams;
  const { data } = await auth.getSession();
  const errorText = params.error === "verify"
    ? "Votre adresse e-mail doit être vérifiée avant d'accepter une invitation. La vérification d'e-mail n'est pas encore activée sur cet environnement."
    : params.error
      ? "Invitation invalide, expirée, déjà utilisée ou non associée à ce compte."
      : null;
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <Link className="brand" href="/">SYNORA Mart</Link>
        <p className="eyebrow">ESPACE VENDEUR</p>
        <h1>Accepter une invitation</h1>
        {params.accepted ? <div className="account-details">
          <h2>Invitation acceptée</h2>
          <p>Votre boutique a été créée en attente de validation par l'administration. Les fonctions vendeur seront disponibles après approbation.</p>
          <Link href="/account">Accéder à mon compte</Link>
        </div> : <>
          <p>Connectez-vous avec l'adresse e-mail qui a reçu l'invitation. Après acceptation, la boutique sera soumise à validation.</p>
          {!data?.user ? <p><Link href="/auth/sign-in">Se connecter</Link></p> : <p>Compte connecté : {data.user.email}</p>}
          {errorText ? <p role="alert" className="form-error">{errorText}</p> : null}
          {params.token && data?.user ? <form action={acceptSellerInvitation}>
            <input type="hidden" name="token" value={params.token} />
            <button className="primary-button">Accepter l'invitation</button>
          </form> : null}
        </>}
      </section>
    </main>
  );
}
