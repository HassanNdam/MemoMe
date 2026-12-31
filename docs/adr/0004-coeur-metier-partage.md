# ADR-0004 · Les règles dans un cœur partagé

- **Statut** : acceptée (2026-12-31)
- **Décideurs** : le propriétaire du projet, avec Claude

## Contexte

MemoMe a des règles précises : lecture des montants tapés comme dans les notes (`Courses:45`, `Zizou:25k`, `1M100`, les « + », les parenthèses), conversion du FCFA au taux fixe de 655,957, classement en 5 groupes de dépenses, totaux du mois et de l'année, échéances, saisie rapide (`#famille`, `@15/01`), fusion de la synchronisation. Elles servent à l'appli web et serviront à l'appli iOS.

## Décision

Ces règles sont écrites une fois, en TypeScript pur, dans `packages/core` (`@memome/core`), sans aucune dépendance. Elles sont testées à 95 % ou plus, avec les 2 248 lignes de dépenses 2022-2026 en jeu de test anonymisé : les totaux de l'Excel doivent être retrouvés au centime.

## Options écartées

| Option                        | Pourquoi                                              |
| ----------------------------- | ----------------------------------------------------- |
| Règles dans les écrans        | Impossibles à tester et à réutiliser dans l'appli iOS |
| Règles côté serveur seulement | L'appli doit calculer hors connexion                  |

## Conséquences

- Le paquet est consommé directement depuis ses sources TypeScript par Vite : pas de compilation séparée.
- Le sprint 1 lui est consacré. Au sprint 0, il ne contient que la parité FCFA, pour vérifier le branchement du monorepo.
- Les données réelles ne vont jamais dans le dépôt : seul un jeu anonymisé sert aux tests.
