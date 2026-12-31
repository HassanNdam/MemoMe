# Travailler sur MemoMe

## Branches (Git Flow)

| Branche           | Part de   | Rôle                                                       |
| ----------------- | --------- | ---------------------------------------------------------- |
| `main`            |           | ce qui est en production ; chaque tag `vX.Y.Z` = un paquet |
| `develop`         | `main`    | la prochaine version ; branche par défaut                  |
| `feature/<sujet>` | `develop` | une fonctionnalité ou une tâche (`feature/s1-2-montants`)  |
| `release/X.Y.Z`   | `develop` | gel, numéro de version, journal                            |
| `hotfix/X.Y.Z`    | `main`    | correctif urgent, reporté ensuite sur `develop`            |

Jamais de push direct sur `main` ni `develop` : tout passe par une pull request, CI au vert, relue (par toi ou par Claude), fusionnée **en squash** sur `develop`.

## Titres de PR et commits

[Conventional Commits](https://www.conventionalcommits.org/fr/) : `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`, `ci:`, `perf:`, `build:`. Avec la fusion en squash, le titre de la PR devient le commit de `develop` : c'est lui que la CI vérifie (`pr-title`) et que git-cliff range dans le journal.

Exemples : `feat(core): lecture des montants en FCFA`, `fix(api): code de connexion expiré refusé`.

## Avant d'ouvrir une PR

```bash
pnpm format && pnpm lint && pnpm typecheck && pnpm test
cd apps/api && vendor/bin/pint && vendor/bin/phpstan analyse && php artisan test
```

Le modèle de PR rappelle le reste : tâche de la feuille de route (`s1-2`…), tests, essai en local sur mobile et ordinateur, accessibilité, aucun secret.

## Livrer une version

1. `git switch develop && git pull && git switch -c release/X.Y.Z`
2. Vérifier en local (`pnpm local`, <http://memome.localhost>), sur le téléphone et sur le PC.
3. Journal : `pnpm dlx git-cliff --unreleased --tag vX.Y.Z --prepend CHANGELOG.md`, commit `chore(release): vX.Y.Z`.
4. PR `release/X.Y.Z` → `main` (fusion classique, pas en squash), puis `main` → `develop`.
5. Tag : `git switch main && git pull && git tag vX.Y.Z && git push origin vX.Y.Z`.
6. Paquet : `pnpm mise-en-ligne`, puis la procédure [`docs/runbooks/mettre-en-ligne-a-la-main.md`](docs/runbooks/mettre-en-ligne-a-la-main.md).

Numéros : `0.x` pendant la construction, `1.0.0` à l'ouverture ; ensuite `1.1.0` pour une fonction, `1.1.1` pour un correctif.

## Correctif urgent

`hotfix/X.Y.Z` depuis `main` → PR vers `main` → tag → paquet et mise en ligne → fusion de `main` dans `develop`.

## Décisions

Une décision d'architecture qui change s'écrit dans une nouvelle fiche `docs/adr/00NN-….md` (modèle : `0000-modele.md`), qui remplace l'ancienne sans l'effacer.
