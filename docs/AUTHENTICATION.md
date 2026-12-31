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

Ne jamais committer `.env.local`, exposer la chaîne Neon ou préfixer les secrets par `EXPO_PUBLIC_`.

## Flux d'inscription
1. Neon Auth crée le compte et la session.
2. Une action serveur crée le profil applicatif et lui attribue uniquement le rôle `client`.
3. Les droits vendeur sont accordés après validation de la boutique.
4. Le rôle administrateur ne peut être accordé que manuellement par le fondateur via un mécanisme serveur audité.

## Limites actuelles
- Les formulaires Web d'inscription et connexion sont ajoutés; ils n'ont pas encore été exécutés dans un navigateur.
- Le flux mobile natif n'est pas encore branché à Neon Auth.
- La vérification d'e-mail, récupération de mot de passe et tests de sessions multi-appareils restent à valider.
- L'origine de production sera ajoutée aux domaines de confiance après autorisation du déploiement.
