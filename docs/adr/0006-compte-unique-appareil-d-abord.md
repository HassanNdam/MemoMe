# ADR-0006 · Un seul compte, le tien, et l'appareil d'abord

- **Statut** : acceptée (2026-12-31)
- **Décideurs** : le propriétaire du projet, avec Claude

## Contexte

MemoMe contient les finances, la famille et les projets d'une seule personne. L'appli doit s'ouvrir et enregistrer sans réseau, et rester simple à utiliser au quotidien.

## Décision

Tout s'enregistre d'abord sur l'appareil (IndexedDB avec Dexie), puis part sur le serveur quand le réseau est là (file d'envoi). La connexion se fait sans mot de passe : un e-mail avec un lien et un code à 6 chiffres, valables 10 minutes, 5 essais. Chaque appareil reçoit un jeton valable un an, révocable depuis les réglages. L'inscription est fermée : seule l'adresse du propriétaire reçoit un code.

## Options écartées

| Option            | Pourquoi                                               |
| ----------------- | ------------------------------------------------------ |
| Mot de passe      | À retenir et à protéger, pour un seul utilisateur      |
| Accès sans compte | Les notes sont privées : l'appli doit être verrouillée |

## Conséquences

- Les e-mails doivent partir de façon fiable : Mailpit en local, une boîte IONOS en production.
- La colonne `password` de la table `users` de Laravel disparaîtra au sprint 5.
- Les jetons d'appareil servent tels quels à l'appli iOS.
