<?php

$fichierVersion = base_path('VERSION');

return [

    /*
    | Version affichée par /api/v1/health et dans la documentation de l'API.
    | Le fichier VERSION est écrit par scripts/mise-en-ligne.sh dans le paquet ; « dev » en local.
    */
    'version' => is_file($fichierVersion) ? trim((string) file_get_contents($fichierVersion)) : 'dev',

    /*
    | Inscription fermée (ADR-0006) : seule cette adresse reçoit un code de connexion.
    | Réglée dans le .env du serveur, jamais dans le dépôt.
    */
    'proprietaire' => strtolower(trim((string) env('MEMOME_EMAIL', ''))),

    /*
    | Le code et le lien envoyés par e-mail : valables 10 minutes, 5 essais pour le code.
    */
    'code' => [
        'minutes' => 10,
        'essais' => 5,
    ],

    /*
    | Un jeton par appareil, valable un an, révocable depuis les réglages.
    */
    'jeton_jours' => 365,

    /*
    | La synchronisation : au plus 500 éléments par envoi, 1 000 par page de réception.
    */
    'synchro' => [
        'lot' => 500,
        'page' => 1000,
    ],

    /*
    | Les sauvegardes (ADR-09) : chaque nuit après l'heure dite (heure du compte), tout le compte en
    | JSON chiffré (AES-256-GCM), gardé en 30 copies dans storage/app/private/sauvegardes et envoyé
    | dans Google Drive s'il est relié. La clé est dans le .env du serveur, jamais dans le dépôt :
    | `php artisan memome:cles` la crée. Sans elle, aucune sauvegarde ne se lit : en garder une
    | copie hors du serveur (gestionnaire de mots de passe).
    */
    'sauvegardes' => [
        'cle' => (string) env('MEMOME_CLE_SAUVEGARDES', ''),
        'heure' => '03:00',
        'copies' => 30,
        'dossier' => 'sauvegardes',
    ],

    /*
    | Google Drive : un projet Google Cloud à toi, un identifiant OAuth de type « Application Web »,
    | l'accès « drive.file » seulement (MemoMe ne voit que les fichiers qu'il a créés).
    | docs/runbooks/google-drive.md dit comment les obtenir.
    */
    'google' => [
        'client_id' => (string) env('MEMOME_GOOGLE_CLIENT_ID', ''),
        'client_secret' => (string) env('MEMOME_GOOGLE_CLIENT_SECRET', ''),
        // L'adresse de retour déclarée chez Google ; par défaut celle de l'appli.
        'retour' => (string) env('MEMOME_GOOGLE_RETOUR', rtrim((string) env('APP_URL', ''), '/').'/api/v1/google/retour'),
        'dossier' => 'MemoMe',
        'copies' => 30,
    ],

    /*
    | Les rappels du matin : un e-mail et une notification sur les appareils abonnés, avec les
    | échéances du jour et celles en retard, à l'heure choisie dans l'appli (07:30 au départ).
    | Les notifications web demandent une paire de clés VAPID, créée par `php artisan memome:cles`.
    */
    'rappels' => [
        'heure' => '07:30',
    ],

    'notifications' => [
        'publique' => (string) env('MEMOME_VAPID_PUBLIQUE', ''),
        'privee' => (string) env('MEMOME_VAPID_PRIVEE', ''),
    ],

];
