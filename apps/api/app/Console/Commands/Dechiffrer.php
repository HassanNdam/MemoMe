<?php

namespace App\Console\Commands;

use App\Sauvegardes\Coffre;
use App\Sauvegardes\SauvegardeIllisible;
use Illuminate\Console\Command;

/**
 * Déchiffre une sauvegarde en JSON lisible, sans passer par l'appli : pour la relire à la main, ou
 * la recharger ailleurs. Il faut la même clé (MEMOME_CLE_SAUVEGARDES) que celle qui l'a chiffrée.
 */
final class Dechiffrer extends Command
{
    protected $signature = 'memome:dechiffrer {fichier : La sauvegarde chiffrée (.memome)} {sortie? : Le fichier JSON à écrire (sinon, à côté)}';

    protected $description = 'Déchiffre une sauvegarde de MemoMe en JSON';

    public function handle(): int
    {
        $fichier = (string) $this->argument('fichier');
        if (! is_file($fichier)) {
            $this->components->error("Fichier introuvable : {$fichier}");

            return self::FAILURE;
        }
        try {
            $json = Coffre::depuisConfig()->dechiffrer((string) file_get_contents($fichier));
        } catch (SauvegardeIllisible $e) {
            $this->components->error($e->getMessage());

            return self::FAILURE;
        }
        $sortie = (string) ($this->argument('sortie') ?? preg_replace('/\.memome$/', '', $fichier).'.json');
        file_put_contents($sortie, $json);
        $this->components->info("Sauvegarde déchiffrée : {$sortie}");

        return self::SUCCESS;
    }
}
