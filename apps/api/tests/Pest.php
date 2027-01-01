<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

pest()->extend(TestCase::class)->in('Feature');
// Une base neuve pour chaque test qui touche aux données (les autres n'en ont pas besoin).
pest()->use(RefreshDatabase::class)->in('Feature/Compte');

/** L'adresse du propriétaire dans les tests : la seule qui reçoit un code. */
const PROPRIETAIRE = 'moi@exemple.fr';

/** Un compte et le jeton d'un de ses appareils. */
function appareil(?User $user = null, string $nom = 'PC · Edge'): array
{
    $user ??= User::factory()->create(['email' => PROPRIETAIRE]);

    return [$user, $user->createToken($nom, ['*'], now()->addYear())->plainTextToken];
}

/** Un instant au format de l'appli, décalé de quelques secondes. */
function instant(int $secondes = 0): string
{
    return now()->utc()->startOfSecond()->addSeconds($secondes)->format('Y-m-d\TH:i:s.v\Z');
}

/**
 * Des éléments valides, tels que l'appli les envoie (packages/core, domaine/types.ts).
 * Exemples inventés : aucune donnée réelle dans le dépôt.
 *
 * @return array<string, mixed>
 */
function element(string $liste, array $champs = []): array
{
    $communs = ['id' => (string) Str::uuid(), 'modifieLe' => instant(), 'supprimeLe' => null];
    $propres = match ($liste) {
        'categories' => ['nom' => 'Jardin', 'couleur' => '#5E8C61', 'vue' => 'tableau', 'ordre' => 0],
        'notes' => [
            'categorieId' => 'notes', 'titre' => 'Réparer la tondeuse', 'texte' => "  Lame à changer\n",
            'cases' => [['texte' => 'Acheter la lame', 'faite' => false]], 'echeance' => '2027-03-31',
            'statut' => 'afaire', 'faitLe' => null, 'objectif' => true, 'archive' => false,
            'sources' => ['Trello'], 'creeLe' => instant(-3600),
        ],
        'budgets' => [
            'annee' => 2027, 'titre' => 'Budget 2027', 'cibles' => [70000, 25000, 18000, 50000, 15000],
            'epargne' => 80000, 'archive' => false,
        ],
        'lignes' => [
            'mois' => '2027-01', 'libelle' => 'Taxi', 'valeur' => '25k', 'centimes' => 3811, 'fcfa' => 25000,
            'genre' => 'depense', 'groupe' => 2, 'ordre' => 0,
        ],
        'dictionnaire' => ['rubrique' => 'depense', 'cle' => 'taxi', 'genre' => 'depense', 'groupe' => 2],
    };

    return array_merge($communs, $propres, $champs);
}
