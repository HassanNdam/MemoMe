# ADR-0002 · API en Laravel et MySQL

- **Statut** : acceptée (2026-12-31)
- **Décideurs** : le propriétaire du projet, avec Claude

## Contexte

L'hébergement est le mutualisé IONOS du propriétaire, avec SSH : PHP et MySQL y tournent nativement, pas de processus permanent. Il faut une connexion, des migrations, des e-mails et des tâches planifiées (sauvegardes de nuit, rappels). Laravel est aussi le terrain de certification du propriétaire.

## Décision

API en Laravel 13 (PHP 8.3 ou plus), MySQL, Sanctum pour les jetons d'appareil, Scramble pour la documentation, Pest pour les tests, Larastan et Pint pour la qualité. Préfixe `/api/v1`. Le site et l'API partagent la même adresse : ni CORS ni cookies entre domaines. Laravel reste léger : contrôleurs fins et classes Action testables, sans architecture hexagonale complète.

## Options écartées

| Option               | Pourquoi                                                               |
| -------------------- | ---------------------------------------------------------------------- |
| PHP sans framework   | Connexion, migrations, e-mails et tâches planifiées seraient à refaire |
| Node (Express, Nest) | Fragile sur un mutualisé sans processus permanent                      |
| Supabase, Firebase   | Les données sortiraient de l'hébergement du propriétaire               |

## Conséquences

- `composer` n'est pas nécessaire chez IONOS : `vendor/` part dans le paquet de mise en ligne (ADR-0010).
- La version de PHP en ligne de commande chez IONOS est à relever (`php -v`, binaire souvent `php8.3-cli`) : tâche s0-9.
- La CI teste sur PHP 8.3 et MySQL ; à aligner sur la version de base relevée chez IONOS.
