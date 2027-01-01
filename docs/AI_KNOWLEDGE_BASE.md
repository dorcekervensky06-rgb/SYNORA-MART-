# SYNORA Mart AI — base de connaissances

## Objectif
Construire un assistant spécialisé dans SYNORA Mart, multilingue (ht, fr, en, es), fondé sur les règles officielles de la plateforme et les informations publiques réellement disponibles.

## Architecture
- Gemini est le modèle de génération, pas la source de vérité.
- Neon PostgreSQL conserve les conversations privées et les articles de connaissance.
- La recherche plein texte PostgreSQL récupère jusqu'à 8 articles approuvés pertinents avant chaque réponse.
- Le catalogue public récent est ajouté comme contexte séparé.
- Les données personnelles, commandes privées, paiements et profils ne sont jamais injectés dans le contexte global.
- L'import de connaissances est réservé aux comptes administrateurs.
- Les lots sont limités à 100 entrées; les doublons sont détectés par empreinte SHA-256.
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
- GET /api/admin/ai-knowledge : statistiques et 50 dernières entrées.
- POST /api/admin/ai-knowledge : importer 1 à 100 entrées JSON par lot; toutes les nouvelles entrées sont enregistrées en brouillon.
- PATCH /api/admin/ai-knowledge : publier une entrée après revue, la retirer de la publication ou l'archiver.
- Interface d'administration : `/admin/ai-knowledge`.
- POST /api/admin/ai-knowledge : importer 1 à 100 entrées JSON par lot.
- Chaque entrée accepte category, language (ht/fr/en/es/multi), title, content, keywords, sourceLabel, sourceUrl et status.
- status vaut draft par défaut; seuls les articles explicitement validés par l'administrateur peuvent être publiés.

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
