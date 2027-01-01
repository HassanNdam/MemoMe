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

];
