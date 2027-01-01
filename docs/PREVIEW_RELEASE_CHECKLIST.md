# SYNORA Mart — préparation de la prévisualisation

## Fonctionnalités présentes dans la branche de travail

- SYNORA Grossiste : catalogue public, paliers tarifaires vendeur, demandes de devis et réponses.
- SYNORA Boost : demande de campagne, dépôt privé de preuve MonCash/NatCash, contrôle administratif et activation après confirmation.
- Assistant SYNORA Mart : Gemini, historique privé par compte, contexte du catalogue public et limite d'utilisation par compte.
- Messagerie privée client-boutique.
- Communauté : publications, réactions, commentaires, signalements et modération administrative.
- Retours : sélection des articles éligibles, demandes, décision administrative et journalisation du remboursement déclaré.
- Commande mobile : séparation par boutique, verrouillage et décrémentation du stock, adresse, zone, commission et paiement.

## Variables serveur à configurer au moment de la prévisualisation

Ne jamais ajouter ces secrets au dépôt GitHub ni à des variables `NEXT_PUBLIC_*`.

- `DATABASE_URL` : chaîne de connexion Neon pour l'environnement Preview.
- `NEON_AUTH_BASE_URL` : URL Neon Auth du projet.
- `NEON_AUTH_COOKIE_SECRET` : secret aléatoire fort d'au moins 32 caractères.
- `GEMINI_API_KEY` : clé Gemini, requise pour activer l'assistant.
- `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION` : identifiants S3 propres à la branche Neon Preview pour les preuves privées.
- `SYNORA_MART_ADMIN_EMAIL` : adresse du compte fondateur.
- `NEXT_PUBLIC_APP_URL` : URL réelle de Preview, utilisée pour les invitations.
- `EXPO_PUBLIC_API_URL` : URL `/api` de Preview pour l'application mobile.

Le bucket privé `payment-proofs` existe déjà dans le projet Neon. Les buckets sont liés aux branches : vérifier les identifiants de la branche Preview avant la mise en service.

## Base de données

La migration `0006_feature_completion.sql` a été exécutée avec succès sur la branche Neon isolée `mart-feature-validation`. Elle n'a pas été appliquée à la branche Neon principale. Appliquer cette migration à l'environnement Preview avant de tester les nouvelles fonctionnalités.

## Activation initiale de l'administration

La base principale ne contient actuellement aucun profil. Le compte fondateur doit d'abord être créé avec Neon Auth. Comme la vérification d'e-mail est désactivée dans la configuration actuelle, ne pas supprimer la vérification d'identité dans le code pour accorder automatiquement le rôle administrateur.

Après la création du compte fondateur, attribuer le rôle administrateur une seule fois depuis une session SQL contrôlée, en vérifiant l'adresse exacte :

```sql
INSERT INTO public.user_roles (profile_id, role)
SELECT id, 'administrator'::public.account_role
FROM public.profiles
WHERE lower(email) = lower('dorcekervensky06@gmail.com')
ON CONFLICT (profile_id, role) DO NOTHING;
```

Contrôler ensuite que la requête a ajouté exactement le profil attendu. Ne pas exposer cette opération dans une route publique.

## Paramètres commerciaux à décider avant les commandes

La base principale contient actuellement :
- aucun taux de commission configuré ;
- aucune zone de livraison active ;
- aucun profil ni boutique approuvée.

Le checkout reste donc volontairement bloqué jusqu'à ce que l'administration définisse le taux de commission et ajoute les zones/frais de livraison. Aucun taux ni tarif n'est inventé dans le code.

## Frontières de déploiement

- Cette branche n'est pas `main`.
- Aucun déploiement Vercel n'a été lancé.
- Aucune variable Vercel ni aucun DNS n'a été modifié.
- Aucune migration n'a été appliquée à la base Neon principale.
- La validation finale doit se faire sur une seule Preview, après configuration des variables et application de la migration sur l'environnement Preview.
- La mise en Production et le domaine `mart.synoratech.net` nécessitent une autorisation distincte.
