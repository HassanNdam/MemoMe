# Outils

Scripts en ligne de commande, lancés à la main depuis la racine du dépôt.

| Outil                    | Sprint | Rôle                                                                                     |
| ------------------------ | ------ | ---------------------------------------------------------------------------------------- |
| import des notes         | S5     | lit l'export JSON du prototype et l'envoie à `POST /api/v1/import`                       |
| jeu de test des dépenses | S1     | anonymise les dépenses 2022-2026 pour les tests du cœur (les vraies restent hors de Git) |

Aucun de ces outils n'écrit de donnée personnelle dans le dépôt : les fichiers d'entrée restent dans `donnees/`, qui est ignoré par Git.
