# SYNORA Mart — Architecture technique

## Objectif
Application marketplace multi-vendeurs pour Haïti, avec application Android et interface web. Le français est la langue par défaut; créole haïtien, anglais et espagnol sont disponibles.

## Stack
- Mobile et web: React Native avec Expo et Expo Router.
- Hébergement web: Vercel (déploiement désactivé tant que la configuration n'est pas validée).
- Backend: projet Supabase distinct de SYNORA Digital.
- Base de données: PostgreSQL via Supabase.
- Authentification: Supabase Auth.
- Fichiers: Supabase Storage.
- Android: EAS Build pour générer l'APK.

## Domaines prévus
- mart.synoratech.net: interface web SYNORA Mart.
- synoratech.net et les autres sous-domaines ne doivent pas être modifiés par ce projet.

## Rôles
- Client et vendeur dans un même compte, avec bascule entre les deux modes.
- Administrateur avec accès privé.
- L'administrateur fondateur attribue et révoque manuellement les droits administrateur.

## Principes de sécurité
- RLS activé sur toutes les tables exposées.
- Les clés privilégiées Supabase ne sont jamais intégrées à l'application mobile ou au navigateur.
- Les opérations administratives sensibles passent par des fonctions serveur protégées.
- Les coordonnées privées des clients et vendeurs ne sont pas publiées automatiquement.
- Les sessions sur plusieurs appareils sont prises en charge.

## Paiements V1
- Paiement à la livraison.
- Transfert MonCash/NatCash avec preuve téléversée et confirmation.
- Les commissions ne sont comptabilisées comme acquises qu'après validation de la livraison et du paiement.
- Aucun encaissement ou partage automatique des fonds sans intégration de paiement autorisée.

## Publication
- GitHub conserve le code source.
- Vercel héberge uniquement la version web après validation.
- EAS Build produit l'APK Android.
- Aucun déploiement en production, changement DNS ou service payant ne sera activé sans validation explicite.
