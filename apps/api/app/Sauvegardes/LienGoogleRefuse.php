<?php

namespace App\Sauvegardes;

use RuntimeException;

/**
 * Google Drive n'a pas pu être relié. `raison` est repris dans l'adresse de retour vers l'appli,
 * qui l'explique : expire (plus de 15 minutes, ou lien déjà servi), refuse (accord refusé chez
 * Google), portee (case d'accès au Drive décochée), echec (autre erreur).
 */
final class LienGoogleRefuse extends RuntimeException
{
    public function __construct(public readonly string $raison, string $message = '')
    {
        parent::__construct($message !== '' ? $message : $raison);
    }
}
