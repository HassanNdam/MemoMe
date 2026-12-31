# MemoMe

Appli personnelle de notes, de projets et de budget : aussi simple que les notes du téléphone, avec des cartes façon Trello pour les projets et un suivi des dépenses tapées comme dans une note (`Courses:45`, `Zizou:25k`). Appli web installable (PWA) et API Laravel, sur un mutualisé IONOS ; appli iOS plus tard, dans ce même dépôt.

Décisions et feuille de route : [`docs/cadrage-technique.html`](docs/cadrage-technique.html) et les fiches [`docs/adr/`](docs/adr/).

## Le dépôt

```
memome/
├── apps/
│   ├── web/            React + TypeScript + Vite, PWA, Tailwind 4 sur les jetons de MemoMe
│   │   └── src/        ui/ (charte) · mise-en-page/ · ecrans/ (un dossier par module) · appli/ (données, thème, adresses)
│   └── api/            Laravel 13 : /api/v1, Sanctum, Scramble, Pest
├── packages/
│   └── core/           @memome/core : les règles (montants, budget, synchro), TypeScript pur
├── tools/              import des notes et des dépenses
├── maquettes/          le prototype qui fonctionne, référence des écrans
├── docs/
│   ├── adr/            fiches de décision 0001 à 0010
│   └── runbooks/       mettre en ligne à la main
├── scripts/
│   ├── appli-locale.sh   compile l'appli pour http://memome.localhost
│   └── mise-en-ligne.sh  prépare le paquet mise-en-ligne/memome-vX.Y.Z/ (hors Git)
└── .github/workflows/  ci.yml (contrôles sur chaque PR), maintenance.yml (audit chaque lundi)
```

## Lancer en local (Laragon)

Prérequis : Laragon (Apache, PHP 8.3+, MySQL 8.4, Mailpit), Node 22, pnpm (`npm i -g pnpm`), Composer. Le dépôt doit être **hors de OneDrive**.

**Une fois** :

```bash
git clone <adresse-du-depot> C:/laragon/www/memome
cd C:/laragon/www/memome
pnpm install
cd apps/api && composer install && cp .env.example .env && php artisan key:generate
```

1. Base : créer la base `memome` (utf8mb4) et un utilisateur `memome` dans HeidiSQL ou phpMyAdmin, puis reporter le mot de passe dans `apps/api/.env` (`DB_PASSWORD`).
2. Adresse : créer `C:\laragon\etc\apache2\sites-enabled\memome.localhost.conf` :

   ```apache
   <VirtualHost *:80>
       ServerName memome.localhost
       DocumentRoot "C:/laragon/www/memome/apps/api/public"
       <Directory "C:/laragon/www/memome/apps/api/public">
           AllowOverride All
           Require all granted
       </Directory>
   </VirtualHost>
   ```

3. Démarrer Apache, MySQL et Mailpit dans Laragon, puis :

   ```bash
   cd apps/api && php artisan migrate
   cd ../.. && pnpm local
   ```

4. Ouvrir <http://memome.localhost> : l'accueil de MemoMe. <http://memome.localhost/api/v1/health> confirme que l'API et la base répondent.

**Au quotidien** :

| Besoin                                            | Commande     | Adresse                            |
| ------------------------------------------------- | ------------ | ---------------------------------- |
| Travailler sur les écrans (rechargement immédiat) | `pnpm dev`   | <http://localhost:5173>            |
| Voir les écrans remplis (données inventées)       | `pnpm dev`   | <http://localhost:5173/?demo>      |
| La charte en vrais composants (développement)     | `pnpm dev`   | <http://localhost:5173/charte>     |
| Voir l'appli comme en production                  | `pnpm local` | <http://memome.localhost>          |
| Documentation de l'API                            |              | <http://memome.localhost/docs/api> |
| E-mails envoyés en local                          |              | <http://localhost:8025> (Mailpit)  |

`pnpm dev` passe les appels `/api` à `memome.localhost` : Laragon doit tourner.

## Commandes utiles

| Commande                                     | Rôle                                                                          |
| -------------------------------------------- | ----------------------------------------------------------------------------- |
| `pnpm lint` · `pnpm typecheck` · `pnpm test` | contrôles du web et du cœur (couverture du cœur ≥ 95 %)                       |
| `pnpm --filter @memome/web test:e2e`         | parcours Playwright et audit axe, ordinateur et mobile (compile d'abord)      |
| `pnpm jeu-de-test --excel … --note …`        | jeu local des vraies dépenses pour les tests du cœur (voir `tools/README.md`) |
| `pnpm format`                                | met en forme TypeScript, CSS, Markdown, YAML (Prettier)                       |
| `cd apps/api && php artisan test`            | tests de l'API (Pest)                                                         |
| `cd apps/api && vendor/bin/pint`             | met en forme le PHP                                                           |
| `cd apps/api && vendor/bin/phpstan analyse`  | analyse statique (Larastan, niveau 6)                                         |
| `pnpm --filter @memome/web icones`           | régénère les icônes de l'appli depuis `public/favicon.svg`                    |
| `pnpm mise-en-ligne`                         | prépare le paquet de la version taguée                                        |

Les mêmes contrôles tournent dans `ci.yml` sur chaque pull request. Rien n'est mis en ligne automatiquement.

## Mettre en ligne

À la main, sur IONOS : [`docs/runbooks/mettre-en-ligne-a-la-main.md`](docs/runbooks/mettre-en-ligne-a-la-main.md). Branches, commits et versions : [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Données personnelles

Aucune donnée réelle dans le dépôt : ni notes, ni dépenses, ni `.env`. Les fichiers d'import restent dans `donnees/`, ignoré par Git.
