# SYNORA Mart — Feuille de route

## Phase 1 — Fondation
- [x] Créer un dépôt GitHub dédié.
- [x] Créer un projet Neon indépendant.
- [x] Ajouter le squelette Next.js Web/API et Expo Android.
- [x] Versionner les migrations PostgreSQL.
- [x] Tester les migrations sur une branche Neon temporaire.
- [x] Appliquer les deux migrations à la branche Neon principale.
- [x] Activer Neon Managed Better Auth sur la branche principale.
- [x] Ajouter les pages Web d'inscription, de connexion et d'espace personnel.
- [x] Activer RLS en mode refus par défaut sur les 37 tables applicatives.
- [ ] Configurer les secrets locaux et tester les flux dans un navigateur.
- [ ] Définir la politique de vérification des e-mails et la récupération de mot de passe.
- [ ] Finaliser les règles RLS contextuelles et les tests d'autorisation.
- [ ] Brancher l'authentification native Android.

## Phase 2 — Parcours essentiels
- [ ] Comptes client/vendeur et approbation des vendeurs invités.
- [ ] Boutiques, catalogue, variantes, images et stocks.
- [ ] Panier, commande, livraison et suivi.
- [ ] Paiement à la livraison et preuve MonCash/NatCash.
- [ ] Grand livre des commissions et rapprochement des paiements vendeurs.
- [ ] Messagerie privée, notifications et évaluations après achat.

## Phase 3 — Outils vendeurs et administration
- [ ] Tableau de bord vendeur, factures et exports.
- [ ] Rapports de livraison, réclamations et retours.
- [ ] Panneau d'administration privé et journal d'audit.
- [ ] Grossiste, coupons, promotions et SYNORA Boost.

## Phase 4 — Validation et publication
- [x] Ajouter un workflow CI GitHub (vérification TypeScript et build Web).
- [ ] Corriger tout échec de CI et valider les builds.
- [ ] Déploiement de prévisualisation Vercel après autorisation.
- [ ] Tests Android et génération EAS.
- [ ] Publication Production et configuration DNS uniquement après accord explicite.
