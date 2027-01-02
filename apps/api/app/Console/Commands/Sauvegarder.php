<?php

namespace App\Console\Commands;

use App\Mail\SauvegardeEchouee;
use App\Models\User;
use App\Sauvegardes\Sauvegardes;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;

/**
 * La sauvegarde de nuit (ADR-09). Le planificateur la lance chaque minute avec --si-besoin : elle
 * ne se fait qu'une fois par nuit, passé 3 h (heure du compte). Un cron qui a manqué l'heure la
 * rattrape au passage suivant. En cas d'échec, un e-mail part au propriétaire.
 */
final class Sauvegarder extends Command
{
    protected $signature = 'memome:sauvegarder {--si-besoin : Seulement si la sauvegarde de cette nuit n’est pas encore faite}';

    protected $description = 'Sauvegarde chiffrée de tout le compte, sur le serveur et dans Google Drive';

    public function handle(Sauvegardes $sauvegardes): int
    {
        $nuit = (bool) $this->option('si-besoin');
        $echecs = 0;
        foreach (User::query()->get() as $user) {
            if ($nuit && ! $this->aFaire($user)) {
                continue;
            }
            $backup = $sauvegardes->faire($user, $nuit ? 'nuit' : 'manuelle');
            if ($backup->serveur === 'ok' && $backup->google !== 'echec') {
                $this->components->info("Sauvegarde faite : {$backup->fichier} ({$backup->elements} éléments)".($backup->google === 'ok' ? ', copiée dans Google Drive.' : '.'));

                continue;
            }
            $echecs++;
            $this->components->error((string) $backup->erreur);
            if ($nuit) {
                Mail::to($user->email)->send(new SauvegardeEchouee($backup));
            }
        }

        return $echecs === 0 ? self::SUCCESS : self::FAILURE;
    }

    /** Passé l'heure de la nuit, et pas encore tentée cette nuit (réussie ou non : un seul e-mail). */
    private function aFaire(User $user): bool
    {
        $maintenant = now($user->fuseau);
        $seuil = $maintenant->copy()->setTimeFromTimeString((string) config('memome.sauvegardes.heure'));
        if ($maintenant->lt($seuil)) {
            return false;
        }

        return ! $user->backups()
            ->where('declenchee', 'nuit')
            ->where('created_at', '>=', $seuil->utc())
            ->exists();
    }
}
