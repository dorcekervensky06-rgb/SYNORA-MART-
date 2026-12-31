# SYNORA Mart — Sécurité et contrôle d'accès

## Règles non négociables
1. Aucun secret Neon, mot de passe de base ou clé privée dans le navigateur, l'APK, GitHub ou une variable `EXPO_PUBLIC_*`.
2. Toute mutation métier passe par une route serveur authentifiée.
3. Le serveur vérifie l'identité et l'autorisation sur la ressource ciblée; connaître un UUID ne donne aucun droit.
4. Les rôles administrateur sont gérés par le serveur et attribués manuellement par le fondateur. Les métadonnées modifiables par l'utilisateur ne sont jamais une source d'autorité.
5. Un vendeur ne peut gérer que sa boutique, ses produits, ses stocks, ses commandes et ses rapports.
6. Un client ne peut consulter que ses propres adresses, commandes, paiements et conversations.
7. Une conversation et ses messages sont visibles uniquement par ses membres.
8. Les preuves de paiement, adresses et pièces justificatives restent privées.
9. Les actions administratives et changements de statut financiers sont audités.

## RLS PostgreSQL
Les migrations initiales activent RLS sur les tables métier sans créer de politique permissive. Cela bloque l'accès direct par défaut. L'API serveur devra appliquer ses contrôles d'autorisation et les politiques RLS contextuelles seront ajoutées après stabilisation du modèle d'identité Neon Auth.

Ne pas ajouter de politique `USING (true)` ou `WITH CHECK (true)` aux tables privées.

## Tests obligatoires avant publication
- Client A ne peut pas lire les commandes, adresses, paiements ou messages du client B.
- Vendeur A ne peut pas modifier les produits, stocks ou commandes du vendeur B.
- Un vendeur ne peut pas s'attribuer un rôle administrateur.
- Un utilisateur non connecté ne peut pas effectuer d'action privée.
- Un administrateur autorisé peut traiter une réclamation; chaque décision est journalisée.
- Les sessions sur deux appareils restent actives simultanément.
- Les erreurs API ne révèlent ni secrets, ni données personnelles, ni détails SQL internes.
