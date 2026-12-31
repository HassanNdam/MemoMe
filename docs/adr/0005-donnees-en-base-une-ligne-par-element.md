# ADR-0005 · Les données en base, une ligne par élément

- **Statut** : acceptée (2026-12-31)
- **Décideurs** : le propriétaire du projet, avec Claude

## Contexte

Les notes, catégories, budgets et lignes de budget sont modifiés depuis l'iPhone et le PC, parfois hors connexion. L'import depuis le prototype doit reprendre son format JSON.

## Décision

Une ligne MySQL par note, catégorie, budget et ligne de budget. Chaque ligne porte un identifiant UUID créé sur l'appareil et sa date de modification : deux appareils qui écrivent en même temps ne s'écrasent pas, et la synchronisation ne crée jamais de doublon. Tables : `users`, `login_codes`, `personal_access_tokens`, `categories`, `notes`, `budgets`, `budget_lines`, `label_dictionary`, `backups`.

## Options écartées

| Option                                  | Pourquoi                                                  |
| --------------------------------------- | --------------------------------------------------------- |
| Les notes en fichiers dans Git          | Fait pour du contenu public, pas pour des données privées |
| Un gros document par mois ou par compte | Source de conflits entre l'iPhone et le PC                |

## Conséquences

- La suppression est une corbeille de 30 jours (date de suppression), pas un effacement immédiat : la synchronisation doit propager les suppressions.
- Les tables arrivent avec leurs sprints (3, 4, 5) ; au sprint 0, seules les tables de Laravel et de Sanctum existent.
