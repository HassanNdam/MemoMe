<?php

namespace App\Sauvegardes;

use RuntimeException;

/** La sauvegarde n'a pas pu être faite ou envoyée. Le message est écrit pour le propriétaire. */
final class SauvegardeImpossible extends RuntimeException {}
