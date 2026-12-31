# ADR-0008 · Git Flow, SemVer et commits normés

- **Statut** : acceptée (2026-12-31)
- **Décideurs** : le propriétaire du projet, avec Claude

## Contexte

Un développeur, une production avec de vraies données, et l'envie de pouvoir revenir en arrière simplement.

## Décision

- Branches `main` (production), `develop` (prochaine version, branche par défaut), `feature/*` depuis `develop`, `release/x.y.z`, `hotfix/x.y.z` depuis `main`.
- Pull request obligatoire, CI au vert avant toute fusion, fusion en squash sur `develop`.
- Titres de PR et commits en Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`, `ci:`, `perf:`, `build:`), vérifiés par la CI.
- Versions SemVer : `0.x` pendant la construction, `1.0.0` à l'ouverture. Un tag `vX.Y.Z` sur `main` = un paquet de mise en ligne.
- Journal des changements généré par git-cliff (`cliff.toml`).

## Options écartées

| Option                               | Pourquoi                                                             |
| ------------------------------------ | -------------------------------------------------------------------- |
| Travail direct sur `main`            | Ni relecture, ni retour arrière simple                               |
| Trunk-based avec déploiement continu | Suppose un déploiement automatique, écarté pour l'instant (ADR-0010) |

## Conséquences

- La protection des branches dépend de l'offre GitHub : sur un dépôt privé, elle peut demander GitHub Pro. Sans elle, la règle « PR obligatoire » reste une discipline.
- Détail des pratiques dans `CONTRIBUTING.md`.
