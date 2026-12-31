# ADR-0007 · Pas de Docker pour l'instant

- **Statut** : acceptée (2026-12-31)
- **Décideurs** : le propriétaire du projet, avec Claude

## Contexte

Le propriétaire travaille sous Windows avec Laragon pour ses autres projets. La production est un mutualisé IONOS, où Docker ne tourne pas.

## Décision

En local : Laragon (Apache, PHP 8.3, MySQL 8.4, Mailpit), Node 22 et pnpm, à l'adresse `http://memome.localhost`. En production : le mutualisé IONOS. Le code reste portable : aucune dépendance à Laragon dans le dépôt, hors de la documentation.

## Options écartées

| Option                        | Pourquoi                                                   |
| ----------------------------- | ---------------------------------------------------------- |
| Docker Compose / Laravel Sail | N'apporte rien sur un mutualisé, alourdit le poste Windows |

## Conséquences

- La CI (Ubuntu, MySQL en service) vérifie que rien ne dépend de Windows.
- Une image Docker viendra le jour d'un passage sur VPS.
