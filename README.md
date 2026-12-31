# SYNORA Mart

Marketplace multi-vendeurs haïtienne — Web et Android.

## Architecture
- `apps/web`: Next.js App Router, interface web et API serveur.
- `apps/mobile`: React Native + Expo Router pour Android.
- `database/migrations`: migrations PostgreSQL versionnées.
- Backend: projet Neon indépendant `synora-mart` (PostgreSQL 17).
- Hébergement web prévu: Vercel; APK Android via Expo EAS.

## Prérequis
- Node.js 20 ou supérieur
- npm 10 ou supérieur
- Compte Neon pour la base de développement
- Expo Go pour les essais mobiles initiaux

## Installation
```bash
npm install
```

Copier `.env.example` vers `.env.local` et renseigner `DATABASE_URL` uniquement côté serveur. Ne jamais utiliser `EXPO_PUBLIC_DATABASE_URL` ni publier une chaîne de connexion.

## Commandes
```bash
npm run dev:web
npm run build:web
npm run typecheck:web
npm run start:mobile
npm run typecheck:mobile
```

## Base de données
Les migrations sont dans `database/migrations`. Elles ont été validées sur une branche Neon temporaire isolée; elles ne sont pas encore appliquées à la branche principale `main`. Consulter [docs/DATABASE.md](docs/DATABASE.md) et [docs/SECURITY.md](docs/SECURITY.md).

## Règles de publication
- GitHub est la source de vérité.
- Aucun déploiement Vercel Production ou changement DNS sans autorisation explicite.
- Aucun service payant ni activation de facturation sans autorisation explicite.
- SYNORA Mart reste isolé des autres produits SYNORA.
