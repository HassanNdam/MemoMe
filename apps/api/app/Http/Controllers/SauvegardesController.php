<?php

namespace App\Http\Controllers;

use App\Models\Backup;
use App\Models\User;
use App\Sauvegardes\Coffre;
use App\Sauvegardes\GoogleDrive;
use App\Sauvegardes\SauvegardeIllisible;
use App\Sauvegardes\SauvegardeImpossible;
use App\Sauvegardes\Sauvegardes;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;

/**
 * @tags Sauvegardes
 */
final class SauvegardesController
{
    /** Le jeton du raccourci iPhone ne sert qu'à GET /export/ios. */
    public const CAPACITE_RACCOURCI = 'export-ios';

    public function __construct(
        private readonly Sauvegardes $sauvegardes,
        private readonly GoogleDrive $drive,
    ) {}

    /**
     * Les sauvegardes.
     *
     * Les 30 sauvegardes gardées sur le serveur (et les échecs des 30 derniers jours), de la plus
     * récente à la plus ancienne, avec l'état de Google Drive et du raccourci iPhone.
     */
    public function index(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $google = $user->compteGoogle;
        $raccourci = self::raccourci($user);

        return response()->json([
            'cle' => self::cleReglee(),
            'heure' => config('memome.sauvegardes.heure'),
            'sauvegardes' => $user->backups()->orderByDesc('created_at')->orderByDesc('id')->limit(60)->get()
                ->map(fn (Backup $b) => self::decrire($b))->values(),
            'google' => [
                'configure' => $this->drive->estConfigure(),
                'relie' => $google !== null,
                'email' => $google?->email,
                'dossier' => config('memome.google.dossier'),
                'erreur' => $google?->erreur,
            ],
            'raccourci' => [
                'actif' => $raccourci !== null,
                'creeLe' => $raccourci?->created_at?->toIso8601ZuluString('millisecond'),
                'dernierUsage' => $raccourci?->last_used_at?->toIso8601ZuluString('millisecond'),
            ],
        ]);
    }

    /**
     * Sauvegarder maintenant.
     *
     * Une sauvegarde chiffrée tout de suite, sur le serveur puis dans Google Drive s'il est relié.
     * La réponse dit ce qui a réussi : `serveur` et `google` valent `ok` ou `echec`, avec `erreur`.
     */
    public function store(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $backup = $this->sauvegardes->faire($user, 'manuelle');

        if (! $backup->estSurLeServeur()) {
            return response()->json(['message' => $backup->erreur, ...self::decrire($backup)], 500);
        }

        return response()->json(self::decrire($backup), 201);
    }

    /**
     * Restaurer une sauvegarde du serveur.
     *
     * Sans `confirmer`, l'aperçu : ce que la sauvegarde contient face à ce que le compte contient.
     * Avec `confirmer: true`, toutes les données sont remplacées (l'état d'avant est d'abord
     * sauvegardé sur le serveur) et la génération change : chaque appareil reçoit la sauvegarde.
     */
    public function restaurer(Request $request, int $sauvegarde): JsonResponse
    {
        $donnees = $request->validate([
            'confirmer' => ['sometimes', 'boolean'],
        ]);
        /** @var User $user */
        $user = $request->user();
        $backup = $user->backups()->whereKey($sauvegarde)->firstOrFail();

        return $this->remplacer($user, fn () => $this->sauvegardes->lire($backup), (bool) ($donnees['confirmer'] ?? false));
    }

    /**
     * Restaurer depuis un fichier.
     *
     * Le contenu d'un fichier de sauvegarde : chiffré par le serveur (.memome, Google Drive, iCloud
     * Drive) ou téléchargé en clair depuis l'appli (.json). Aperçu, puis remplacement confirmé,
     * comme pour une sauvegarde du serveur.
     */
    public function restaurerFichier(Request $request): JsonResponse
    {
        $donnees = $request->validate([
            /** Le texte du fichier, tel quel. */
            'fichier' => ['required', 'string', 'max:30000000'],
            'confirmer' => ['sometimes', 'boolean'],
        ]);
        /** @var User $user */
        $user = $request->user();

        return $this->remplacer($user, fn () => $this->sauvegardes->lire($donnees['fichier']), (bool) ($donnees['confirmer'] ?? false));
    }

    /** @param  callable(): array<string, mixed>  $lire */
    private function remplacer(User $user, callable $lire, bool $confirmer): JsonResponse
    {
        try {
            $sauvegarde = $lire();
            if (! $confirmer) {
                return response()->json(['apercu' => $this->sauvegardes->apercu($user, $sauvegarde)]);
            }
            $resultat = $this->sauvegardes->restaurer($user, $sauvegarde);
        } catch (SauvegardeIllisible|SauvegardeImpossible $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json([
            'generation' => $resultat['generation'],
            'avant' => self::decrire($resultat['avant']),
        ]);
    }

    /** @return array<string, mixed> */
    public static function decrire(Backup $b): array
    {
        return [
            'id' => $b->id,
            'le' => $b->created_at->toIso8601ZuluString('millisecond'),
            'declenchee' => $b->declenchee,
            'taille' => $b->taille,
            'elements' => $b->elements,
            'serveur' => $b->serveur,
            'google' => $b->google,
            'erreur' => $b->erreur,
        ];
    }

    public static function raccourci(User $user): ?PersonalAccessToken
    {
        return $user->tokens()->get()->first(fn (PersonalAccessToken $t) => $t->abilities === [self::CAPACITE_RACCOURCI]);
    }

    private static function cleReglee(): bool
    {
        try {
            Coffre::depuisConfig();

            return true;
        } catch (SauvegardeImpossible) {
            return false;
        }
    }
}
