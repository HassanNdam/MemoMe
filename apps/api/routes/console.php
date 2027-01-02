<?php

use Illuminate\Support\Facades\Schedule;

/*
| Le planificateur, lancé chaque minute par une tâche cron (chez IONOS, une fois dans l'espace
| client ; en local, `php artisan schedule:work`). Chaque tâche décide elle-même si c'est l'heure :
| un cron moins fréquent, ou qui a sauté un passage, rattrape au suivant.
*/

// La sauvegarde de nuit, passé 3 h (ADR-09).
Schedule::command('memome:sauvegarder --si-besoin')->everyMinute()->withoutOverlapping();

// Les rappels du matin, à l'heure choisie dans l'appli.
Schedule::command('memome:rappels')->everyMinute()->withoutOverlapping();
