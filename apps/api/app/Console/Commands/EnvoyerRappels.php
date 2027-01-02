<?php

namespace App\Console\Commands;

use App\Mail\EcheancesDuMatin;
use App\Models\User;
use App\Rappels\Echeances;
use App\Rappels\Notifications;
use App\Rappels\Resume;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;

/**
 * Le rappel du matin : passé l'heure choisie (heure du compte), une fois par jour, un e-mail et une
 * notification sur chaque appareil abonné, avec les échéances du jour et celles en retard. Rien ne
 * part s'il n'y en a aucune.
 */
final class EnvoyerRappels extends Command
{
    protected $signature = 'memome:rappels {--essai : Envoie tout de suite une notification d’essai à chaque appareil abonné}';

    protected $description = 'Envoie le rappel du matin : échéances du jour et en retard';

    public function handle(Echeances $echeances, Notifications $notifications): int
    {
        if ($this->option('essai')) {
            foreach (User::query()->get() as $user) {
                $recues = $notifications->envoyer($user, [
                    'titre' => 'Les notifications marchent',
                    'corps' => 'Tu recevras ici les échéances du jour, chaque matin.',
                    'adresse' => '/reglages/rappels',
                ]);
                $this->components->info("{$recues} appareil(s) sur {$user->abonnements()->count()} ont reçu la notification d’essai.");
            }

            return self::SUCCESS;
        }
        foreach (User::query()->get() as $user) {
            $reglages = $user->rappels();
            $maintenant = CarbonImmutable::now($user->fuseau);
            $jour = $maintenant->format('Y-m-d');
            if ($reglages['traiteLe'] === $jour || $maintenant->format('H:i') < $reglages['heure']) {
                continue;
            }

            $liste = $echeances->du($user, $maintenant);
            $total = count($liste['aujourdhui']) + count($liste['enRetard']);
            if ($total > 0) {
                if ($reglages['email']) {
                    Mail::to($user->email)->send(new EcheancesDuMatin($liste));
                }
                $recues = $notifications->envoyer($user, Resume::notification($liste));
                $this->components->info(Resume::titre($liste).($reglages['email'] ? ' : e-mail envoyé' : ' : pas d’e-mail').", {$recues} notification(s).");
            }
            $user->changerRappels(['traiteLe' => $jour]);
        }

        return self::SUCCESS;
    }
}
