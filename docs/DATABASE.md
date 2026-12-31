# SYNORA Mart — Modèle de données

Les migrations `0001_initial_schema.sql`, `0002_marketplace_operations.sql` et `0003_seller_invitations.sql` constituent le socle PostgreSQL. Elles ont été appliquées à la branche Neon principale.

## Comptes et boutiques
- `profiles`, `user_roles`, `stores`, `seller_staff`, `seller_invitations`, `categories`
- Neon Managed Better Auth stocke les identités dans le schéma privé `neon_auth`.
- Un profil applicatif est associé à l'identifiant Auth; l'inscription attribue uniquement le rôle `client`.
- Les vendeurs sont intégrés par invitation privée. Le jeton brut n'est jamais stocké : seul son SHA-256 est conservé.
- Une invitation expire après sept jours, peut être révoquée et ne peut être acceptée qu'une seule fois par un compte dont l'e-mail correspond.
- L'acceptation crée une boutique en statut `pending`; le rôle vendeur n'est attribué qu'après approbation administrative.

## Catalogue et grossiste
- `products`, `product_images`, `product_variants`, `wholesale_tiers`
- Le catalogue vendeur permet l'enregistrement en brouillon, les catégories, le SKU, couleur, taille et stock de la première variante.
- Les images sont stockées dans le bucket Neon Object Storage `product-images` (public_read); la base conserve uniquement la clé objet. Les URL de téléversement sont temporaires et générées côté serveur après contrôle de propriété de la boutique. Formats autorisés : JPEG, PNG et WebP; taille maximale : 5 Mo; maximum trois images par produit.
- Les catégories françaises initiales sont définies dans `database/seeds/001_marketplace_categories.sql`.
- `product_questions`, `wholesale_quote_requests`
- Les prix sont enregistrés en gourdes haïtiennes (GDS) et les quantités sont contrôlées par contraintes SQL.

## Achat, livraison et paiements
- `carts`, `cart_items`, `orders`, `order_items`, `delivery_addresses`, `delivery_zones`
- `payments`, `payment_proofs`, `delivery_reports`, `return_requests`, `complaints`
- Le checkout Web crée une commande par boutique, enregistre une adresse, réserve le stock, crée le paiement en attente et inscrit la commission calculée sur le sous-total. Il exige un taux de commission et une zone de livraison configurés par l'administrateur.
- Les preuves MonCash/NatCash sont stockées dans le bucket privé `payment-proofs`; le vendeur consulte une URL temporaire, puis confirme ou rejette le paiement.
- Chaque livraison doit avoir un rapport unique dans `delivery_reports`, avec montant encaissé, date, notes, preuve privée dans `delivery-evidence` et confirmation du client. L'administrateur valide ou rejette le rapport.
- Le paiement à la livraison, MonCash et NatCash sont les méthodes proposées. Le dépôt et la vérification des preuves MonCash/NatCash, la confirmation de paiement et le suivi restent à construire.

## Paramètres commerciaux
- `platform_settings` conserve les paramètres sensibles du commerce, dont le taux de commission global; il reste nul jusqu'à la décision explicite de l'administrateur.
- `delivery_zones` contient les zones actives et leurs frais de livraison. Aucune zone ni aucun tarif n'est présélectionné.

## Finances vendeurs et promotions
- `commission_ledger`, `seller_settlements`, `promo_codes`, `promo_redemptions`, `promotion_campaigns`
- Le taux de commission n'est pas fixé dans le code. Les soldes et paiements devront être rapprochés par des opérations serveur auditées.

## Messagerie et communauté
- `conversations`, `conversation_members`, `messages`, `notifications`
- `favorites`, `community_posts`, `community_comments`, `user_blocks`, `reviews`

## Gouvernance et sécurité
- `audit_logs` conserve les actions administratives.
- RLS est activé sur les tables applicatives, sans politiques permissives. Les requêtes publiques directes sont donc bloquées par défaut.
- Les routes serveur utilisent une connexion privée; elles doivent vérifier les permissions de chaque utilisateur avant toute opération.
- Les tests d'isolation client/vendeur/admin restent obligatoires avant toute publication.
- L'acceptation d'invitation exige une session authentifiée, la correspondance exacte entre l'e-mail du compte et celui invité, ainsi que la possession du jeton secret à usage unique.
- L'envoi automatique d'e-mail n'est pas configuré : l'administrateur transmet manuellement le lien privé généré.
