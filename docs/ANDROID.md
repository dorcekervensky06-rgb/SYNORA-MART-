# SYNORA Mart Android

## Configuration
- Expo SDK 54, Expo Router, React Native 0.81.
- Android package: `com.synoratech.mart`.
- Deep-link scheme: `synoramart://`.
- EAS profile `preview` produces an installable APK (`buildType: apk`).
- EAS profile `production` produces an Android App Bundle (`buildType: app-bundle`).

## Build de test
Depuis la racine du dépôt, avec Node.js 22 :
1. Installer les dépendances : `npm install`.
2. Installer EAS CLI : `npm install --global eas-cli`.
3. Se connecter au compte Expo propriétaire du projet : `eas login`.
4. Lier le projet Expo et créer le projectId : `eas build:configure`.
5. Définir `EXPO_PUBLIC_API_URL` avec l'URL HTTPS de l'API de prévisualisation, suivie de `/api`.
6. Lancer `eas build --profile preview --platform android`.
7. Installer l'APK depuis le lien fourni par EAS et tester connexion, catalogue, panier et images.

## État
Le profil APK est préparé et les écrans natifs catalogue, détail produit, connexion, inscription, compte et panier sont présents dans le dépôt. La génération finale n'a pas encore été lancée : elle dépend du compte Expo, d'une URL API HTTPS autorisée dans Neon Auth et des tests sur appareil.

Aucun déploiement Production ni changement DNS n'est inclus dans ce processus. Vérifier les quotas EAS disponibles avant de lancer une compilation cloud; ne pas activer de plan payant sans autorisation.
