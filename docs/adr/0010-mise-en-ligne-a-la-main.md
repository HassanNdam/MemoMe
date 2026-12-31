# ADR-0010 · Mise en ligne à la main, pour l'instant

- **Statut** : acceptée (2026-12-31)
- **Décideurs** : le propriétaire du projet (décision du 31 décembre 2026), avec Claude

## Contexte

Le propriétaire veut d'abord faire tourner l'appli en local, puis la mettre en ligne lui-même sur IONOS. Un déploiement automatique demanderait dès maintenant une clé SSH dans GitHub, une préproduction et ses réglages, pour un seul utilisateur.

## Décision

- Pas de déploiement automatique ni de préproduction pour l'instant.
- `ci.yml` reste : à chaque pull request et à chaque push sur `develop` et `main`, il teste (web, cœur, API, titre de PR) et ne met rien en ligne. `maintenance.yml` audite les dépendances chaque semaine.
- À chaque version, `scripts/mise-en-ligne.sh` prépare sur le PC `mise-en-ligne/memome-vX.Y.Z/` (hors Git) : appli compilée, `vendor/` sans les outils de dev, archive avec empreinte et notice.
- Le propriétaire met en ligne en suivant `docs/runbooks/mettre-en-ligne-a-la-main.md` : sauvegarde, `php artisan down --render="errors::503"`, envoi par rsync ou SFTP sans toucher au `.env` ni à `storage/`, `migrate --force`, `optimize`, `up`, vérification de `/api/v1/health`. Retour arrière avec le paquet précédent.

## Options écartées

| Option                                             | Pourquoi                                                                            |
| -------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Déploiement automatique par GitHub Actions (SSH)   | Écarté pour l'instant par le propriétaire ; prévu dans le sprint « Plus tard » (d1) |
| Préproduction (`staging.`)                         | Même raison ; le local tient ce rôle                                                |
| Envoi des sources et `composer install` chez IONOS | Composer souvent absent ou mal configuré sur un mutualisé                           |

## Conséquences

- Quelques secondes de page de maintenance à chaque version : la racine d'un sous-domaine mutualisé ne peut pas toujours être un lien symbolique.
- Chaque paquet correspond exactement à un commit : le script refuse un arbre de travail modifié.
- Le passage au déploiement automatique (d1) reprendra le même paquet : seul l'envoi changera.
