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
- `product_questions`, `wholesale_quote_requests`
- Les prix sont enregistrés en gourdes haïtiennes (GDS) et les quantités sont contrôlées par contraintes SQL.

## Achat, livraison et paiements
- `carts`, `cart_items`, `orders`, `order_items`, `delivery_addresses`, `delivery_zones`
- `payments`, `payment_proofs`, `delivery_reports`, `return_requests`, `complaints`
- Le paiement à la livraison et les preuves MonCash/NatCash sont pris en charge au niveau du modèle. La validation effective reste un workflow serveur à construire.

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
- L'acceptation d'invitation exige une session authentifiée et un e-mail vérifié. La vérification d'e-mail est actuellement désactivée dans Neon Auth; il faut la configurer avant d'utiliser le parcours réel.
- L'envoi automatique d'e-mail n'est pas configuré : l'administrateur transmet manuellement le lien privé généré.
