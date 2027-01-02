<?php

namespace App\Rappels;

use App\Models\AbonnementNotifications;
use App\Models\User;

/** Les notifications web du compte : qui est abonné, et l'envoi à tous ses appareils. */
final class Notifications
{
    public function __construct(private readonly EnvoiNotifications $envoi) {}

    /** Les clés VAPID sont réglées dans le .env du serveur. */
    public static function sontConfigurees(): bool
    {
        return config('memome.notifications.publique') !== '' && config('memome.notifications.privee') !== '';
    }

    /**
     * Envoie à chaque appareil abonné (ou à ceux donnés). Un appareil désabonné de son côté est
     * oublié. Renvoie le nombre d'appareils qui l'ont reçue.
     *
     * @param  array{titre: string, corps: string, adresse: string}  $message
     * @param  iterable<AbonnementNotifications>|null  $abonnements
     */
    public function envoyer(User $user, array $message, ?iterable $abonnements = null): int
    {
        if (! self::sontConfigurees()) {
            return 0;
        }
        $recues = 0;
        foreach ($abonnements ?? $user->abonnements()->get() as $abonnement) {
            $resultat = $this->envoi->envoyer($abonnement, $message);
            if ($resultat === 'expire') {
                $abonnement->delete();
            }
            $recues += $resultat === 'ok' ? 1 : 0;
        }

        return $recues;
    }
}
