<?php

namespace App\Rappels;

use Carbon\CarbonImmutable;

/** Les mots du rappel du matin, les mêmes dans l'e-mail et dans la notification. */
final class Resume
{
    /**
     * « 2 échéances aujourd'hui, 1 en retard »
     *
     * @param  array{aujourdhui: list<array<string, string>>, enRetard: list<array<string, string>>}  $echeances
     */
    public static function titre(array $echeances): string
    {
        $jour = count($echeances['aujourdhui']);
        $retard = count($echeances['enRetard']);
        $morceaux = [];
        if ($jour > 0) {
            $morceaux[] = $jour.($jour === 1 ? ' échéance' : ' échéances').' aujourd’hui';
        }
        if ($retard > 0) {
            $morceaux[] = $jour > 0 ? "{$retard} en retard" : $retard.($retard === 1 ? ' échéance' : ' échéances').' en retard';
        }

        return implode(', ', $morceaux);
    }

    /**
     * Le texte de la notification : les titres, ceux du jour d'abord, coupés à 140 caractères.
     *
     * @param  array{aujourdhui: list<array<string, string>>, enRetard: list<array<string, string>>}  $echeances
     * @return array{titre: string, corps: string, adresse: string}
     */
    public static function notification(array $echeances): array
    {
        $notes = [...$echeances['aujourdhui'], ...$echeances['enRetard']];
        $corps = implode(', ', array_column($notes, 'titre'));
        if (mb_strlen($corps) > 140) {
            $corps = rtrim(mb_substr($corps, 0, 139)).'…';
        }

        return [
            'titre' => self::titre($echeances),
            'corps' => $corps,
            // Une seule note : elle s'ouvre directement. Sinon, l'écran des échéances.
            'adresse' => count($notes) === 1 ? '/notes/'.rawurlencode($notes[0]['id']) : '/echeances',
        ];
    }

    /** « en retard depuis le 28 déc. » */
    public static function retard(string $echeance): string
    {
        return 'en retard depuis le '.CarbonImmutable::parse($echeance)->locale('fr')->isoFormat('D MMM');
    }
}
