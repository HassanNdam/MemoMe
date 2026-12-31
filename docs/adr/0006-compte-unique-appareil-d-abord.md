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

## Précisions (sprint 3, 2026-12-31)

- **Base de l'appareil** : une base IndexedDB `memome` (Dexie), une table par liste (`categories`, `notes`, `budgets`, `lignes`), un élément par ligne sous son identifiant. À l'ouverture, les catégories fixes qui manquent sont créées et ce qui est à la corbeille depuis plus de 30 jours est effacé. L'appli demande au navigateur un stockage durable (`navigator.storage.persist`).
- **Lire et écrire** : les écrans lisent par `useDonnees()` et écrivent par `useActions()`. Chaque action applique une règle du cœur, met l'écran à jour tout de suite, puis écrit dans la base ; un changement fait dans un autre onglet revient seul (`liveQuery`). La file d'envoi vers le serveur s'y branchera au sprint 5.
- **Rien ne se perd à la fermeture** : une écriture encore en file dans IndexedDB quand l'onglet se ferme ou se recharge serait perdue. Chaque écriture est donc notée d'abord dans un journal (`localStorage`, qui écrit tout de suite), effacée une fois confirmée, et ce qui reste est remis dans la base au démarrage suivant, sauf si la base a plus récent.
- **Données d'exemple** (`?demo`) et tests : le même code, sur une base en mémoire qui oublie tout à la fermeture de l'onglet.
- **Note neuve** : elle reste un brouillon en mémoire tant qu'elle est vide ; on ne laisse pas de note vide derrière soi. Le texte s'enregistre une demi-seconde après la dernière touche, les choix (statut, étoile, échéance, catégorie, cases) tout de suite, et ce qui reste part quand on quitte la note ou l'appli.
- **Corbeille** : une note supprimée y reste 30 jours ; le message « Annuler » la remet aussitôt, l'écran Réglages › Corbeille plus tard. Une catégorie supprimée envoie ses notes dans Notes rapides, après confirmation.
