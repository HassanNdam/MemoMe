# ADR-0001 · Un seul dépôt, appli iOS comprise

- **Statut** : acceptée (2026-12-31)
- **Décideurs** : le propriétaire du projet, avec Claude

## Contexte

MemoMe a une API, une appli web installable (PWA) et, plus tard, une appli iOS qui reprendra les écrans web avec Capacitor. Un seul développeur, qui veut un outil simple à faire vivre.

## Décision

Un seul dépôt GitHub privé, en monorepo pnpm : `apps/web` (React), `apps/api` (Laravel), `packages/core` (règles partagées), `tools` (import). L'appli iOS viendra dans `apps/ios`. Le dépôt vit hors de OneDrive (`C:\laragon\www\memome`), sinon `node_modules` et `vendor` rendent tout très lent.

## Options écartées

| Option                        | Pourquoi                                                                                                         |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Un dépôt mobile à part        | Utile avec React Native ; ici l'appli iOS emballe le site compilé, il faudrait publier le front à chaque version |
| Un dépôt par appli (web, API) | Deux PR et deux versions pour une seule fonctionnalité, contrats d'API qui divergent                             |

## Conséquences

- Une PR peut changer l'API, le cœur et l'écran ensemble ; une seule CI les vérifie.
- Une seule version (tag `vX.Y.Z`) pour tout le produit.
- La CI doit savoir ne tester que ce qui change si le dépôt grossit (filtres pnpm, chemins) : à revoir après la version 1.0.
