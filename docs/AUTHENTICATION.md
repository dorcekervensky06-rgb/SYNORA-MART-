# Configuration de l'authentification

SYNORA Mart utilise Neon Managed Better Auth sur le projet Neon dédié.

- Auth URL: `https://ep-dry-paper-bmlojooe.neonauth.c-18.us-east-1.aws.neon.tech/synora_mart/auth`
- Schéma géré par Neon: `neon_auth`
- Fournisseur: Better Auth managé
- Connexion e-mail/mot de passe activée.
- Inscription ouverte actuellement; la vérification obligatoire des e-mails n'est pas activée et reste à décider.
- Les origines localhost sont autorisées pour les tests locaux.
- Aucun domaine de production n'est autorisé ni configuré.

## Variables serveur
Définir dans `.env.local` (non versionné):
- `DATABASE_URL`: chaîne de connexion PostgreSQL privée de Neon.
- `NEON_AUTH_BASE_URL`: URL Auth ci-dessus.
- `NEON_AUTH_COOKIE_SECRET`: secret aléatoire unique d'au moins 32 caractères.
- `SYNORA_MART_ADMIN_EMAIL`: adresse de l'administrateur fondateur; variable privée, jamais exposée au client.

Ne jamais committer `.env.local`, exposer la chaîne Neon ou préfixer les secrets par `EXPO_PUBLIC_`.

## Flux de rôles
1. Neon Auth crée le compte et la session.
2. Une action serveur crée le profil applicatif et lui attribue le rôle `client`.
3. Le rôle `administrator` est accordé uniquement si l'adresse correspond exactement à `SYNORA_MART_ADMIN_EMAIL` et que Neon Auth confirme `emailVerified = true`.
4. L'attribution initiale de l'administrateur est inscrite dans `audit_logs`.
5. Les droits vendeur sont accordés après validation de la boutique; aucun formulaire public ne peut attribuer le rôle administrateur.

L'adresse administrateur ne doit pas être codée dans GitHub. La variable `SYNORA_MART_ADMIN_EMAIL` sera renseignée dans l'environnement serveur privé une fois l'adresse confirmée. Comme la vérification d'e-mail n'est pas encore activée, l'attribution automatique restera bloquée jusqu'à ce que la vérification soit effectivement activée et testée.

## Limites actuelles
- Les formulaires Web et mobiles d'inscription et connexion sont ajoutés; les tests réels navigateur/appareil restent à faire.
- Les écrans mobiles natifs d'inscription, connexion et compte ainsi que les routes API dédiées sont ajoutés. Le stockage du cookie de session utilise Expo SecureStore; ce flux doit encore être vérifié sur un vrai appareil Android et avec l'origine de prévisualisation autorisée.
- La vérification d'e-mail, récupération de mot de passe et tests de sessions multi-appareils restent à valider.
- L'origine de production sera ajoutée aux domaines de confiance après autorisation du déploiement.
