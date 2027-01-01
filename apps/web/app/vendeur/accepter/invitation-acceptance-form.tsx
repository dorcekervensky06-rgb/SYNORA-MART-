"use client";

import { useEffect, useState } from "react";
import { acceptSellerInvitation } from "./actions";

export function InvitationAcceptanceForm() {
  const [token, setToken] = useState("");

  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const value = fragment.get("token") ?? "";
    if (/^[A-Za-z0-9_-]{40,60}$/.test(value)) setToken(value);
    // The bearer token is read from the fragment (never sent in the HTTP request URL),
    // then removed from the visible address bar and current history entry.
    if (window.location.hash) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, []);

  if (!token) {
    return <p className="muted">Ouvrez le lien d'invitation complet reçu de SYNORA Mart. Si le lien a déjà été ouvert ou est expiré, demandez une nouvelle invitation.</p>;
  }

  return (
    <form action={acceptSellerInvitation}>
      <input type="hidden" name="token" value={token} />
      <button className="primary-button">Accepter l'invitation</button>
    </form>
  );
}
