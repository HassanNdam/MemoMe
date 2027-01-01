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

## Précisions (sprint 4, 2027-01-01)

- **Cinquième table, `dictionnaire`** (base en version 2, ajoutée sans toucher aux autres) : les libellés rangés à la main (`MotAppris`). Son identifiant est fait de la rubrique et de la clé du libellé (`depense:zizou`) : deux appareils qui apprennent le même mot écrivent la même ligne, sans doublon. Côté serveur, ce sera la table `label_dictionary` de l'ADR-0005 (sprint 5).
- **Le dictionnaire qui range une ligne** est recalculé sur l'appareil à chaque saisie : appris des lignes déjà notées (le classement le plus fréquent, puis le plus récent), puis des corrections, qui passent toujours devant. Les entrées et les dépenses apprennent à part (« Paris » est un gain ou une mise) ; sans rubrique, la dernière correction l'emporte.
- **Ordre des lignes** : chaque ligne porte sa place dans le mois (`ordre`), dans l'ordre de saisie. Sans elle, IndexedDB relirait les lignes dans l'ordre de leurs identifiants, c'est-à-dire au hasard.
- **Corriger une ligne** qui change de classement range aussi les autres lignes du même libellé dans ce mois, si elles étaient rangées comme elle. Les autres mois ne bougent pas.
- **Années archivées** : leurs lignes et leur budget sont en lecture seule, sur l'écran comme dans les actions.

## Précisions (sprint 5, 2027-01-01)

- **Connexion** : l'e-mail porte le code dans son objet (il se lit dans la notification) et un lien vers `APP_URL/connexion?lien=…`, jamais vers l'adresse de la requête. Le code est haché comme un mot de passe, le lien par SHA-256 ; un seul code valable à la fois, 10 minutes, 5 essais, et 5 demandes par quart d'heure. La réponse à une demande de code est la même pour toute adresse. La colonne `password` de `users` a disparu.
- **Appli verrouillée** : sur les vraies données de l'appareil, sans session, tout écran mène à la connexion, puis revient à l'écran demandé. Les données d'exemple (`?demo`) restent ouvertes. La session (jeton d'un an, nom de l'appareil) est gardée dans `localStorage` : l'appli installée la retrouve, un autre onglet l'apprend aussitôt.
- **Jeton refusé** (appareil déconnecté à distance, jeton expiré) : l'appli se verrouille au prochain échange. Ses données et sa file d'envoi restent sur l'appareil, et partent à la reconnexion. « Me déconnecter » envoie d'abord ce qui attend.
- **File d'envoi** : IndexedDB passe en version 3, avec la table `envois` (un élément par identifiant, la version à envoyer) et le repère de synchronisation (curseur, génération). Chaque écriture y note ce qui a changé, dans la même transaction ; tout ce qui existait avant la version 3 y entre. Une version reçue du serveur, au moins aussi récente, la retire de la file.
- **Quand ça part** : un instant après chaque écriture, au retour du réseau, quand l'appli revient au premier plan, et chaque minute tant qu'elle est visible. Un seul échange à la fois, même entre onglets (verrous du navigateur) ; envoi par lots de 500, réception par pages de 1 000.
- **Ce qu'on voit** : l'état en deux mots dans la barre du haut et le menu (« Enregistré », « Envoi… », « 3 en attente », « Pas envoyé »), la phrase entière en bas de l'accueil et dans les réglages, « Enregistré sur cet appareil » dans l'éditeur tant que le serveur n'a pas la note, et le nombre de changements en attente dans le bandeau hors connexion.
- **Import du prototype** : par fichier ou texte collé, avec un aperçu (notes, catégories à créer, budgets, mois et lignes, mois déjà tapés à la main). Seuls le neuf et le plus récent sont écrits : rejouer l'import ne double rien et n'écrase pas ce qui a changé depuis dans MemoMe.
