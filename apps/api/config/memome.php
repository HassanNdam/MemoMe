<?php

$fichierVersion = base_path('VERSION');

return [

    /*
    | Version affichée par /api/v1/health et dans la documentation de l'API.
    | Le fichier VERSION est écrit par scripts/mise-en-ligne.sh dans le paquet ; « dev » en local.
    */
    'version' => is_file($fichierVersion) ? trim((string) file_get_contents($fichierVersion)) : 'dev',

];
