<?php

namespace App\Console\Commands;

use App\Sauvegardes\Coffre;
use Illuminate\Console\Command;
use RuntimeException;

/**
 * Crée les clés qui manquent dans le .env : celle des sauvegardes et la paire VAPID des
 * notifications web. Une clé déjà réglée n'est jamais remplacée : les sauvegardes faites avec
 * elle deviendraient illisibles, et les appareils abonnés ne recevraient plus rien.
 */
final class CreerCles extends Command
{
    protected $signature = 'memome:cles {--afficher : Affiche les clés à créer sans toucher au .env}';

    protected $description = 'Crée les clés des sauvegardes et des notifications qui manquent dans le .env';

    public function handle(): int
    {
        $aEcrire = [];
        if (config('memome.sauvegardes.cle') === '') {
            $aEcrire['MEMOME_CLE_SAUVEGARDES'] = Coffre::nouvelleCle();
        } else {
            $this->components->info('MEMOME_CLE_SAUVEGARDES est déjà réglée : elle reste.');
        }
        if (config('memome.notifications.publique') === '' || config('memome.notifications.privee') === '') {
            [$aEcrire['MEMOME_VAPID_PUBLIQUE'], $aEcrire['MEMOME_VAPID_PRIVEE']] = self::clesVapid();
        } else {
            $this->components->info('Les clés des notifications (MEMOME_VAPID_…) sont déjà réglées : elles restent.');
        }
        if ($aEcrire === []) {
            return self::SUCCESS;
        }

        if ($this->option('afficher')) {
            foreach ($aEcrire as $nom => $valeur) {
                $this->line("{$nom}={$valeur}");
            }

            return self::SUCCESS;
        }

        $fichier = app()->environmentFilePath();
        $env = is_file($fichier) ? (string) file_get_contents($fichier) : '';
        foreach ($aEcrire as $nom => $valeur) {
            $ligne = "{$nom}={$valeur}";
            $env = preg_match("/^{$nom}=.*$/m", $env)
                ? (string) preg_replace("/^{$nom}=.*$/m", $ligne, $env)
                : rtrim($env)."\n{$ligne}\n";
            $this->components->info("{$nom} créée dans le .env.");
        }
        file_put_contents($fichier, $env);

        if (isset($aEcrire['MEMOME_CLE_SAUVEGARDES'])) {
            $this->newLine();
            $this->components->warn('Copie MEMOME_CLE_SAUVEGARDES dans ton gestionnaire de mots de passe : sans elle, aucune sauvegarde ne se relit (Google Drive, iCloud Drive), même sur un nouveau serveur.');
        }
        $this->components->info('Pense à php artisan config:cache si la configuration est en cache.');

        return self::SUCCESS;
    }

    /**
     * Une paire de clés VAPID (courbe P-256), en base64url : la publique (65 octets, non
     * compressée) pour le navigateur, la privée (32 octets) pour signer les envois.
     *
     * @return array{0: string, 1: string}
     */
    private static function clesVapid(): array
    {
        $options = ['curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC];
        // Sous Windows (Laragon), OpenSSL ne crée pas de clé sans son fichier de configuration,
        // que PHP range dans extras/ssl. Le serveur (Linux) le trouve seul.
        $ini = php_ini_loaded_file();
        if (PHP_OS_FAMILY === 'Windows' && ! getenv('OPENSSL_CONF') && $ini && is_file(dirname($ini).'/extras/ssl/openssl.cnf')) {
            $options['config'] = dirname($ini).'/extras/ssl/openssl.cnf';
        }
        $cle = openssl_pkey_new($options);
        $ec = $cle === false ? null : (openssl_pkey_get_details($cle)['ec'] ?? null);
        if (! is_array($ec)) {
            throw new RuntimeException('OpenSSL n’a pas pu créer les clés des notifications : '.openssl_error_string());
        }
        $octets = fn (string $valeur) => str_pad($valeur, 32, "\0", STR_PAD_LEFT);
        $base64url = fn (string $brut) => rtrim(strtr(base64_encode($brut), '+/', '-_'), '=');

        return [$base64url("\x04".$octets($ec['x']).$octets($ec['y'])), $base64url($octets($ec['d']))];
    }
}
