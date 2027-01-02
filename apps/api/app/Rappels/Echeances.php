<?php

namespace App\Rappels;

use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Les échéances du matin, avec la même règle que l'écran Échéances (packages/core,
 * echeances/echeances.ts, aSuivre) : une note compte si elle a une échéance, n'est pas faite, ni
 * archivée, ni à la corbeille.
 */
final class Echeances
{
    /**
     * @return array{aujourdhui: list<array{id: string, titre: string, categorie: string, echeance: string}>, enRetard: list<array{id: string, titre: string, categorie: string, echeance: string}>}
     */
    public function du(User $user, CarbonImmutable $jour): array
    {
        $cle = $jour->format('Y-m-d');
        $categories = DB::table('categories')->where('user_id', $user->id)->pluck('nom', 'id');
        $notes = DB::table('notes')
            ->where('user_id', $user->id)
            ->whereNotNull('echeance')
            ->where('echeance', '<=', $cle)
            ->where('statut', '!=', 'fait')
            ->where('archive', false)
            ->whereNull('supprime_le')
            ->orderBy('echeance')
            ->orderBy('titre')
            ->get(['id', 'titre', 'categorie_id', 'echeance']);

        $resultat = ['aujourdhui' => [], 'enRetard' => []];
        foreach ($notes as $note) {
            $echeance = substr((string) $note->echeance, 0, 10);
            $resultat[$echeance === $cle ? 'aujourdhui' : 'enRetard'][] = [
                'id' => (string) $note->id,
                'titre' => trim((string) $note->titre) !== '' ? trim((string) $note->titre) : 'Sans titre',
                'categorie' => (string) ($categories[$note->categorie_id] ?? self::categorieFixe((string) $note->categorie_id)),
                'echeance' => $echeance,
            ];
        }

        return $resultat;
    }

    /** Les catégories fixes de l'appli n'ont pas toujours de ligne en base. */
    private static function categorieFixe(string $id): string
    {
        return match ($id) {
            'notes' => 'Notes rapides',
            'argent' => 'Argent',
            'archives' => 'Archives',
            default => '',
        };
    }
}
