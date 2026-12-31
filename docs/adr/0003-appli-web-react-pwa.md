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
