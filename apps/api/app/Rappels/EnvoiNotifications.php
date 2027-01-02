<?php

namespace App\Rappels;

use App\Models\AbonnementNotifications;

/** L'envoi d'une notification web à un appareil abonné. Remplacé par un faux dans les tests. */
interface EnvoiNotifications
{
    /**
     * @param  array{titre: string, corps: string, adresse: string}  $message
     * @return 'ok'|'expire'|'echec' expire : l'appareil s'est désabonné, l'abonnement est à oublier
     */
    public function envoyer(AbonnementNotifications $abonnement, array $message): string;
}
