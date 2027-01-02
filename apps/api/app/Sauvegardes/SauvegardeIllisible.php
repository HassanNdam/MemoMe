<?php

namespace App\Sauvegardes;

use RuntimeException;

/** Le fichier donné n'est pas une sauvegarde que MemoMe sait relire. Le message dit pourquoi. */
final class SauvegardeIllisible extends RuntimeException {}
