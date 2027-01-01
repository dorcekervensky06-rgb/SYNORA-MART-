# SYNORA Mart AI — base de connaissances

## Objectif
Construire un assistant spécialisé dans SYNORA Mart, multilingue (ht, fr, en, es), fondé sur les règles officielles de la plateforme et les informations publiques réellement disponibles.

## Architecture
- Gemini est le modèle de génération, pas la source de vérité.
- Neon PostgreSQL conserve les conversations privées et les articles de connaissance.
- La recherche PostgreSQL combine recherche plein texte et correspondance des mots-clés, puis récupère jusqu'à 8 articles approuvés pertinents avant chaque réponse.
- Le catalogue public récent est ajouté comme contexte séparé.
- Les données personnelles, commandes privées, paiements et profils ne sont jamais injectés dans le contexte global.
- L'import de connaissances est réservé aux comptes administrateurs.
- Chaque requête d'import est limitée à 100 entrées et insérée atomiquement en une opération SQL; l'interface découpe automatiquement un fichier JSON complet en lots séquentiels jusqu'à 200 000 entrées. Les doublons sont détectés par empreinte SHA-256.
- Les nouvelles entrées sont en brouillon par défaut. La publication est réservée à une validation éditoriale explicite par un administrateur.

## Cible de 200 000 entrées
La cible est un objectif de capacité, pas une permission de fabriquer 200 000 faits. Chaque entrée doit avoir une catégorie, une langue, un titre, un contenu, des mots-clés et une source identifiable. Ne pas importer des paraphrases répétitives comme s'il s'agissait de connaissances distinctes.

Répartition indicative à adapter aux sources disponibles:
- 30 000 : produits, catégories, attributs et guides d'achat;
- 25 000 : boutiques, vendeurs, règles de publication et gestion de stock;
- 25 000 : commandes, paiements et reçus;
- 20 000 : livraison, zones, frais et suivi;
- 20 000 : SYNORA Grossiste;
- 15 000 : SYNORA Boost et campagnes;
- 20 000 : retours, réclamations et remboursements;
- 15 000 : comptes, sécurité, confidentialité et assistance;
- 15 000 : communauté, messagerie et règles de conduite;
- 15 000 : FAQ et parcours utilisateurs multilingues.

Les répartitions sont des quotas de planification, pas des contenus déjà rédigés ni des chiffres d'importation.

## API d'administration
- GET /api/admin/ai-knowledge : statistiques, progression vers 200 000 et 50 dernières entrées.
- POST /api/admin/ai-knowledge : importer 1 à 100 entrées JSON par requête. Toute nouvelle entrée est enregistrée en brouillon.
- L'interface accepte un fichier JSON contenant jusqu'à 200 000 entrées et le transmet automatiquement par lots de 100; une erreur indique le lot concerné et le nombre déjà importé.
- PATCH /api/admin/ai-knowledge : publier une entrée après revue, la retirer de la publication ou l'archiver.
- Interface réservée aux administrateurs : `/admin/ai-knowledge`.
- Champs acceptés : category, language (ht/fr/en/es/multi), title, content, keywords, sourceLabel et sourceUrl.
- Les doublons sont filtrés par empreinte SHA-256; les entrées non documentées ou sans source ne doivent pas être importées.

## Premier corpus de départ

Les fichiers `docs/ai-knowledge-seed.json` et `docs/ai-knowledge-seed-02.json` contiennent respectivement 40 et 28 fiches, soit 68 fiches de départ en français, créole haïtien, anglais et espagnol. Elles décrivent uniquement des comportements vérifiés dans les routes et l'interface du dépôt. Elles sont destinées à l'import via `/admin/ai-knowledge` et restent en brouillon jusqu'à leur validation par un administrateur. Ce corpus de départ ne constitue pas une base de 200 000 entrées et ne remplace pas les futures politiques officielles, les conditions commerciales ou les guides utilisateurs validés.

## Exemple d'import
```json
{
  "sourceLabel": "Documentation officielle SYNORA Mart",
  "entries": [
    {
      "category": "commandes",
      "language": "fr",
      "title": "Comment suivre une commande",
      "content": "Connectez-vous à votre compte puis ouvrez la section Commandes pour consulter le statut des achats associés à votre profil.",
      "keywords": ["commande", "suivi", "achat", "statut"],
      "sourceLabel": "Guide utilisateur SYNORA Mart",
      "status": "draft"
    }
  ]
}
```

## Mise en service
1. Appliquer la migration 0007 uniquement à la base Preview après configuration.
2. Déployer une Preview autorisée et tester les routes avec un compte administrateur.
3. Importer les sources documentées par lots; vérifier les doublons et la couverture des 4 langues.
4. Faire valider les articles avant publication.
5. Mesurer la pertinence de recherche, les réponses sans source et les erreurs avant toute activation publique.
