<?php

namespace App\Sauvegardes;

use App\Models\Backup;
use App\Models\User;
use App\Synchro\ElementInvalide;
use App\Synchro\Listes;
use App\Synchro\Synchronisation;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * Les sauvegardes du compte (ADR-09) : les faire (fichier chiffré sur le serveur, copie dans
 * Google Drive), les relire, et remplacer les données par l'une d'elles.
 */
final class Sauvegardes
{
    public function __construct(
        private readonly Synchronisation $synchro,
        private readonly GoogleDrive $drive,
    ) {}

    /**
     * Tout le compte, corbeille comprise, au format des sauvegardes de l'appli (packages/core,
     * echange/sauvegarde.ts) : le même que GET /export et que « Télécharger une sauvegarde ».
     *
     * @return array<string, mixed>
     */
    public function exporter(User $user): array
    {
        return [
            'format' => 'memome',
            'version' => 1,
            'exporteLe' => now()->utc()->format('Y-m-d\TH:i:s.v\Z'),
            ...$this->synchro->tout($user),
        ];
    }

    /**
     * Le fichier chiffré d'une sauvegarde toute fraîche, et le nombre d'éléments qu'il contient.
     *
     * @return array{contenu: string, elements: int}
     */
    public function chiffrer(User $user): array
    {
        $sauvegarde = $this->exporter($user);
        $json = (string) json_encode($sauvegarde, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        return [
            'contenu' => Coffre::depuisConfig()->chiffrer($json, $sauvegarde['exporteLe']),
            'elements' => self::nombre($sauvegarde),
        ];
    }

    /**
     * Fait une sauvegarde : le fichier chiffré sur le serveur, puis sa copie dans Google Drive s'il
     * est relié. Ne lève jamais : ce qui a réussi ou échoué est dans la ligne du journal.
     */
    public function faire(User $user, string $declenchee): Backup
    {
        $backup = new Backup(['user_id' => $user->id, 'declenchee' => $declenchee, 'serveur' => 'echec']);
        try {
            ['contenu' => $contenu, 'elements' => $elements] = $this->chiffrer($user);
            $nom = 'memome-'.now($user->fuseau)->format('Y-m-d-His').'.memome';
            if (! Storage::disk('local')->put(self::chemin($nom), $contenu)) {
                throw new SauvegardeImpossible('Le fichier n’a pas pu être écrit sur le serveur (disque plein ?).');
            }
            $backup->fill(['fichier' => $nom, 'taille' => strlen($contenu), 'elements' => $elements, 'serveur' => 'ok']);
        } catch (Throwable $e) {
            if (! $e instanceof SauvegardeImpossible) {
                report($e);
            }
            $backup->erreur = $e instanceof SauvegardeImpossible ? $e->getMessage() : 'Erreur inattendue : '.$e->getMessage();
            $backup->save();

            return $backup;
        }

        // L'état d'avant une restauration reste sur le serveur : c'est un filet, pas une copie de plus.
        $compte = $declenchee === 'restauration' ? null : $user->compteGoogle;
        if ($compte !== null) {
            try {
                $this->drive->envoyer($compte, $nom, $contenu);
                $backup->google = 'ok';
            } catch (SauvegardeImpossible $e) {
                $backup->google = 'echec';
                $backup->erreur = 'Google Drive : '.$e->getMessage();
            }
        }
        $backup->save();
        $this->elaguer($user);

        return $backup;
    }

    /**
     * Une sauvegarde relue : depuis le serveur (un fichier du journal) ou depuis un fichier donné,
     * chiffré par le serveur ou téléchargé en clair depuis l'appli.
     *
     * @return array<string, mixed>
     */
    public function lire(Backup|string $source): array
    {
        if ($source instanceof Backup) {
            $contenu = $source->estSurLeServeur() ? Storage::disk('local')->get(self::chemin((string) $source->fichier)) : null;
            if ($contenu === null) {
                throw new SauvegardeIllisible('Le fichier de cette sauvegarde n’est plus sur le serveur.');
            }
            $source = $contenu;
        }
        if (Coffre::enveloppe($source) !== null) {
            try {
                $source = Coffre::depuisConfig()->dechiffrer($source);
            } catch (SauvegardeImpossible $e) {
                throw new SauvegardeIllisible($e->getMessage());
            }
        }
        $lu = json_decode($source, true);
        if (! is_array($lu) || ($lu['format'] ?? null) !== 'memome') {
            throw new SauvegardeIllisible('Ce fichier n’est pas une sauvegarde de MemoMe. Une sauvegarde du prototype s’importe par « Importer mes notes du prototype ».');
        }
        if (($lu['version'] ?? null) !== 1) {
            throw new SauvegardeIllisible('Cette sauvegarde vient d’une version plus récente de MemoMe.');
        }
        foreach (Listes::NOMS as $liste) {
            $elements = $lu[$liste] ?? [];
            if (! is_array($elements) || ! array_is_list($elements)) {
                throw new SauvegardeIllisible('Cette sauvegarde est abîmée (liste « '.$liste.' »).');
            }
            $lu[$liste] = $elements;
        }

        return $lu;
    }

    /**
     * Ce que la sauvegarde contient, face à ce que le compte contient aujourd'hui : l'aperçu
     * montré avant de remplacer.
     *
     * @param  array<string, mixed>  $sauvegarde
     * @return array{exporteLe: string|null, sauvegarde: array<string, int>, actuel: array<string, int>}
     */
    public function apercu(User $user, array $sauvegarde): array
    {
        return [
            'exporteLe' => is_string($sauvegarde['exporteLe'] ?? null) ? $sauvegarde['exporteLe'] : null,
            'sauvegarde' => self::compter($sauvegarde),
            'actuel' => self::compter($this->synchro->tout($user)),
        ];
    }

    /**
     * Remplace toutes les données du compte par celles de la sauvegarde. Rien n'est touché si un
     * seul élément est abîmé ; l'état d'avant est d'abord sauvegardé sur le serveur. La génération
     * change : chaque appareil efface ce qu'il a, puis reçoit la sauvegarde.
     *
     * @param  array<string, mixed>  $sauvegarde
     * @return array{generation: int, avant: Backup}
     */
    public function restaurer(User $user, array $sauvegarde): array
    {
        $abimes = 0;
        foreach (Listes::NOMS as $liste) {
            foreach ($sauvegarde[$liste] ?? [] as $element) {
                try {
                    Listes::versLigne($liste, $element);
                } catch (ElementInvalide) {
                    $abimes++;
                }
            }
        }
        if ($abimes > 0) {
            throw new SauvegardeIllisible(($abimes === 1 ? 'Un élément' : "{$abimes} éléments").' de cette sauvegarde '.($abimes === 1 ? 'est abîmé' : 'sont abîmés').' : rien n’a été remplacé.');
        }

        $avant = $this->faire($user, 'restauration');
        if (! $avant->estSurLeServeur()) {
            throw new SauvegardeImpossible('L’état actuel n’a pas pu être sauvegardé, rien n’a été remplacé : '.$avant->erreur);
        }

        $generation = DB::transaction(function () use ($user, $sauvegarde) {
            $generation = $this->synchro->effacer($user);
            $this->synchro->recevoir($user, array_intersect_key($sauvegarde, array_flip(Listes::NOMS)));

            return $generation;
        });

        return ['generation' => $generation, 'avant' => $avant];
    }

    /**
     * Garde les 30 dernières sauvegardes sur le serveur ; les échecs restent 30 jours au journal.
     */
    private function elaguer(User $user): void
    {
        $vieilles = $user->backups()
            ->where('serveur', 'ok')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->skip((int) config('memome.sauvegardes.copies'))
            ->take(1000)
            ->get();
        foreach ($vieilles as $vieille) {
            Storage::disk('local')->delete(self::chemin((string) $vieille->fichier));
            $vieille->delete();
        }
        $user->backups()->where('serveur', 'echec')->where('created_at', '<', now()->subDays(30))->delete();
    }

    public static function chemin(string $nom): string
    {
        return config('memome.sauvegardes.dossier').'/'.basename($nom);
    }

    /** @param  array<string, mixed>  $listes */
    public static function nombre(array $listes): int
    {
        return array_sum(array_map(fn (string $l) => is_array($listes[$l] ?? null) ? count($listes[$l]) : 0, Listes::NOMS));
    }

    /**
     * Ce qu'on voit dans l'appli : les éléments en place, et les notes de la corbeille à part.
     *
     * @param  array<string, mixed>  $listes
     * @return array<string, int>
     */
    private static function compter(array $listes): array
    {
        $vivants = fn (string $l) => array_values(array_filter(
            is_array($listes[$l] ?? null) ? $listes[$l] : [],
            fn ($e) => is_array($e) && empty($e['supprimeLe']),
        ));
        $notes = is_array($listes['notes'] ?? null) ? $listes['notes'] : [];

        return [
            'notes' => count($vivants('notes')),
            'corbeille' => count($notes) - count($vivants('notes')),
            'categories' => count($vivants('categories')),
            'budgets' => count($vivants('budgets')),
            'lignes' => count($vivants('lignes')),
        ];
    }
}
