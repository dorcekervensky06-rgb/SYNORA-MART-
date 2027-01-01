# SYNORA Mart — Feuille de route

## Phase 1 — Fondation
- [x] Créer un dépôt GitHub dédié.
- [x] Créer un projet Neon indépendant.
- [x] Ajouter le squelette Next.js Web/API et Expo Android.
- [x] Versionner les migrations PostgreSQL.
- [x] Tester les migrations sur une branche Neon temporaire.
- [x] Appliquer les migrations 0001, 0002 et 0003 à la branche Neon principale.
- [x] Activer Neon Managed Better Auth sur la branche principale.
- [x] Ajouter les pages Web d'inscription, de connexion et d'espace personnel.
- [x] Activer RLS en mode refus par défaut sur les tables applicatives.
- [ ] Configurer les secrets locaux et tester les flux dans un navigateur.
- [ ] Définir et activer la politique de vérification des e-mails et la récupération de mot de passe.
- [ ] Finaliser les règles RLS contextuelles et les tests d'autorisation.
- [x] Ajouter les écrans natifs Android d'inscription, connexion et compte avec stockage de session sécurisé à tester sur appareil.

## Phase 2 — Parcours essentiels
- [x] Système d'invitation privée des vendeurs sélectionnés par l'administrateur.
- [x] Génération de liens d'invitation à usage unique, hachage des jetons et expiration après 7 jours.
- [x] Acceptation d'invitation liée à l'e-mail du compte et création d'une boutique en attente.
- [x] Révocation des invitations et journalisation des actions administratives.
- [x] Interface privée de validation des boutiques et attribution du rôle vendeur après approbation.
- [ ] Configurer l'envoi automatique des invitations et notifications.
- [x] Première gestion du catalogue vendeur : création en brouillon, prix GDS, catégorie, SKU, couleur, taille, stock et archivage.
- [x] Téléversement sécurisé de 1 à 3 photos produit (JPG/PNG/WebP, 5 Mo max.) avec Neon Object Storage.
- [x] Publication d’un produit en brouillon après ajout d’au moins une photo.
- [ ] Édition complète, gestion de plusieurs variantes par produit et modération des images.
- [x] Catalogue public Web/Android, recherche de produits, fiche détaillée et panier avec contrôle de stock.
- [x] Formulaire Web de commande avec adresse, zone de livraison, paiement à la livraison, MonCash ou NatCash.
- [x] Création atomique d'une commande par boutique, réservation de stock et écriture du grand livre des commissions.
- [x] Paramètres administrateur pour le taux de commission et les tarifs des zones de livraison (aucune valeur inventée).
- [x] Téléversement privé des preuves MonCash/NatCash, examen vendeur et confirmation/rejet du paiement.
- [x] Historique des commandes client et confirmation de réception.
- [x] Espace vendeur pour accepter, préparer et expédier les commandes.
- [x] Rapport obligatoire après livraison avec montant encaissé, notes, date et preuve privée (photo/PDF).
- [x] Validation administrative du rapport après confirmation de réception par le client.
- [x] API de demandes de retour, contrôle de propriété/éligibilité, examen administratif et enregistrement manuel des remboursements.
- [x] API de signalement, masquage et retrait du contenu communautaire par l’administration.
- [ ] Notifications automatiques et suivi détaillé.
- [ ] Paiement à la livraison et preuve MonCash/NatCash.
- [x] Écriture initiale du grand livre des commissions à la création de commande.
- [ ] Rapprochement et règlements périodiques des paiements vendeurs.
- [x] API et interface de messagerie privée client-vendeur avec contrôle des membres de conversation.
- [ ] Notifications automatiques et évaluations après achat.

## Phase 3 — Outils vendeurs et administration
- [ ] Tableau de bord vendeur, factures et exports.
- [ ] Rapports de livraison, réclamations et retours.
- [x] Première page d'administration privée pour invitations et approbation des vendeurs, avec journal d'audit.
- [ ] Étendre le panneau d'administration aux commandes, paiements, commissions et modération.
- [x] SYNORA Grossiste : catalogue, paliers tarifaires, demandes de devis et réponse vendeur.
- [x] SYNORA Boost : demandes de campagnes, dépôt privé de preuve et activation après validation administrative.
- [ ] Coupons et conversion complète d’un devis grossiste en commande.

## Phase 4 — Validation et publication
- [x] Ajouter un workflow CI GitHub (vérification TypeScript et build Web).
- [ ] Vérifier la dernière exécution CI après les ajouts du système d'invitation.
- [ ] Déploiement de prévisualisation Vercel après autorisation.
- [x] Configurer le profil EAS interne pour générer un APK Android de test.
- [ ] Tester l'authentification native, connecter l'URL API de prévisualisation et générer l'APK.
- [ ] Publication Production et configuration DNS uniquement après accord explicite.
