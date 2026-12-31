# ADR-0004 · Les règles dans un cœur partagé

- **Statut** : acceptée (2026-12-31)
- **Décideurs** : le propriétaire du projet, avec Claude

## Contexte

MemoMe a des règles précises : lecture des montants tapés comme dans les notes (`Courses:45`, `Zizou:25k`, `1M100`, les « + », les parenthèses), conversion du FCFA au taux fixe de 655,957, classement en 5 groupes de dépenses, totaux du mois et de l'année, échéances, saisie rapide (`#famille`, `@15/01`), fusion de la synchronisation. Elles servent à l'appli web et serviront à l'appli iOS.

## Décision

Ces règles sont écrites une fois, en TypeScript pur, dans `packages/core` (`@memome/core`), sans aucune dépendance. Elles sont testées à 95 % ou plus, et confrontées aux 2 248 lignes de dépenses 2022-2026 : les totaux de l'Excel doivent être retrouvés au centime.

## Options écartées

| Option                        | Pourquoi                                              |
| ----------------------------- | ----------------------------------------------------- |
| Règles dans les écrans        | Impossibles à tester et à réutiliser dans l'appli iOS |
| Règles côté serveur seulement | L'appli doit calculer hors connexion                  |

## Conséquences

- Le paquet est consommé directement depuis ses sources TypeScript par Vite : pas de compilation séparée.
- Le sprint 1 lui est consacré. Au sprint 0, il ne contient que la parité FCFA, pour vérifier le branchement du monorepo.
- Les données réelles ne vont jamais dans le dépôt.

## Précision (31/12/2026, sprint 1)

Le dépôt est public : même sans libellés, les montants mois par mois diraient les revenus. Il n'y a donc pas de jeu « anonymisé » dans le dépôt. Les tests du dépôt n'utilisent que des exemples inventés ; ce sont eux qui tournent en CI et tiennent les 95 %. Le jeu des vraies dépenses est préparé sur le PC par `pnpm jeu-de-test` (outil `tools/jeu-de-test-depenses.mjs`, sans dépendance) dans `donnees/jeu-de-test/`, que Git ignore ; le test `packages/core/src/donnees-reelles.test.ts` le lit s'il existe, et se met de côté sinon.

Résultat au 31/12/2026 : 2 248 montants sur 2 248 au centime, les 60 mois de l'Excel retrouvés au centime, la note brute « Dépenses 2026 » lue mois par mois comme l'Excel, et un classement juste à 97,5 % avec le dictionnaire appris (86,9 % en apprenant au fil de l'eau, 83,4 % avec les seuls mots clés).
