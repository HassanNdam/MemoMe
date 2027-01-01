<?php

namespace App\Synchro;

use InvalidArgumentException;

/** Un élément reçu qu'on ne peut pas enregistrer tel quel : champ manquant, mauvais type… */
final class ElementInvalide extends InvalidArgumentException {}
