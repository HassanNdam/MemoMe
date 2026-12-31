# ADR-0003 · Appli web en React, installable et hors connexion

- **Statut** : acceptée (2026-12-31)
- **Décideurs** : le propriétaire du projet, avec Claude

## Contexte

Le prototype (`maquettes/memome-prototype.html`) fonctionne et sert au quotidien : un seul fichier d'environ 1 000 lignes de JavaScript, sans types ni tests. La version hébergée doit s'installer sur l'iPhone, marcher sans réseau et préparer l'appli iOS.

## Décision

React + TypeScript + Vite, en appli web progressive (`vite-plugin-pwa`) : icône sur l'écran d'accueil, plein écran, service worker. Tailwind 4 lit les jetons de la charte (`apps/web/src/styles/jetons.css`, repris du `:root` du prototype, en clair et en sombre) ; sa palette par défaut est désactivée, seules les couleurs de MemoMe existent. Tests avec Vitest et happy-dom, lint avec oxlint.

## Options écartées

| Option                            | Pourquoi                                                                                |
| --------------------------------- | --------------------------------------------------------------------------------------- |
| Garder le JavaScript du prototype | Se casse vite en grandissant ; sa logique passe dans le cœur, son style dans les jetons |
| Next.js                           | Exige un serveur Node, absent du mutualisé                                              |
| Laravel + Inertia                 | Gêne le hors-ligne et l'appli iOS, qui a besoin d'un front autonome                     |

## Conséquences

- Le site compilé est servi par Laravel (route de repli, `index.html` renommé `app.html`) : la page de maintenance couvre aussi l'appli.
- Le service worker ne sert jamais `/api`, `/docs` ni `/up`.
- Les écrans sont réécrits en composants au sprint 2, à partir du prototype.

## Précisions (sprint 2, 2026-12-31)

- **Adresses** : React Router 8, en mode navigateur (`/argent/2026/12`, `/notes/<id>`). Laravel sert déjà l'appli pour toute adresse qui n'est ni un fichier ni `/api` : chaque écran a une adresse qu'on peut ouvrir directement, garder en favori ou partager entre deux appareils. Les adresses sont construites en un seul endroit, `src/appli/adresses.ts`. Écarté : les adresses à `#`, qui marchent partout mais se lisent mal et se partagent mal.
- **Couches de l'appli** : `src/ui/` les composants de la charte, sans logique métier ; `src/mise-en-page/` la coquille (menu latéral à partir de 900 px, onglets en bas en dessous) et l'écran plein ; `src/ecrans/` un dossier par module du cadrage ; `src/appli/` ce qui relie les écrans au cœur (données, thème, adresses, tableau de bord). Les règles restent dans `packages/core`.
- **Données** : les écrans lisent tout par `useDonnees()`. Au sprint 2, elles sont vides (seules les catégories fixes existent), ou d'exemple avec `?demo` dans l'adresse : des notes et des dépenses inventées, jamais enregistrées, pour voir les écrans remplis et pour les tests. Au sprint 3, IndexedDB (Dexie) prend leur place sans changer les écrans.
- **Accessibilité** : contrastes des jetons vérifiés par un test (4,5:1 en clair et en sombre), zone à toucher de 44 px au moins (utilitaire `zone-tactile`), lien « Aller au contenu », focus placé sur le contenu à chaque changement d'écran, un titre d'onglet par écran. Audit axe-core sans défaut sur tous les écrans ; il passera dans Playwright au sprint 3.
