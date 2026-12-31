# SYNORA Mart — Architecture technique

## Objectif
Marketplace haïtienne multi-vendeurs avec application Android et interface web. Le français est la langue par défaut; créole haïtien, anglais et espagnol sont prévus.

## Stack retenue
- Web et API: Next.js (App Router), déployable sur Vercel après autorisation.
- Android: React Native, Expo et Expo Router; génération APK/AAB avec EAS.
- Backend et base relationnelle: projet Neon dédié `synora-mart`, PostgreSQL 17.
- Authentification prévue: Neon Auth (Managed Better Auth), à configurer puis tester avant ouverture des comptes.
- Fichiers: Neon Object Storage ou stockage S3 compatible, à configurer après validation des besoins.
- Source de vérité: dépôt GitHub SYNORA-MART-.

## Infrastructure isolée
- Projet Neon: `misty-mouse-65227702`, région `aws-us-east-1`, branche `main`, base `synora_mart`.
- Le projet est distinct de SYNORA Academy, SYNORA Digital et SYNORA Center.
- Domaine web prévu: `mart.synoratech.net`.
- Le domaine racine et les autres sous-domaines ne doivent pas être modifiés.

## Comptes et rôles
- Un même compte peut utiliser le mode client et le mode vendeur.
- Les droits administrateur sont accordés et révoqués manuellement par le fondateur.
- Les sessions simultanées sur plusieurs appareils doivent rester indépendantes.
- Les coordonnées privées ne sont jamais exposées dans les pages publiques.

## Sécurité
- RLS activé sur les tables exposées; en l'absence de politiques explicites, l'accès direct est refusé par défaut.
- L'API serveur vérifie l'identité, les rôles et la propriété de chaque ressource avant toute lecture ou mutation.
- Les secrets de base de données restent côté serveur et ne sont jamais préfixés `EXPO_PUBLIC_`.
- Les opérations administratives sensibles sont exécutées côté serveur et journalisées.
- Les messages ne sont accessibles qu'aux membres de la conversation.
- Les règles RLS finales doivent être testées avec les rôles client, vendeur et administrateur avant toute mise en production.

## Vendeurs et paiements V1
- Les vendeurs invités gèrent leurs propres produits, stocks et commandes.
- Paiement à la livraison ou transfert MonCash/NatCash avec preuve et confirmation.
- Une commission n'est due qu'après validation de la livraison et du paiement.
- Le taux de commission reste à définir; aucun pourcentage n'est codé comme règle définitive.
- Aucun encaissement ou partage automatique de fonds sans intégration de paiement autorisée.

## Publication
- GitHub conserve le code source et les migrations versionnées.
- Vercel hébergera le web après validation explicite.
- EAS servira à produire l'APK Android.
- Aucun déploiement Production, changement DNS ou service payant ne sera activé sans validation explicite.
