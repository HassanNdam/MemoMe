<?php

namespace App\Sauvegardes;

/**
 * Le chiffrement des sauvegardes (ADR-09) : AES-256-GCM sur le JSON compressé, avec la clé de
 * MEMOME_CLE_SAUVEGARDES. Le fichier reste un JSON lisible par n'importe quel outil :
 *
 *   {"format": "memome-chiffre", "version": 1, "exporteLe": "…", "cle": "a1b2c3d4",
 *    "chiffrement": "AES-256-GCM", "compression": "gzip", "iv": "…", "tag": "…", "donnees": "…"}
 *
 * `iv`, `tag` et `donnees` sont en base64. `cle` est l'empreinte de la clé (8 caractères), pour
 * reconnaître une sauvegarde faite avec une autre clé. L'en-tête est authentifié avec les données :
 * changer la date ou l'empreinte rend le fichier illisible.
 */
final class Coffre
{
    public const FORMAT = 'memome-chiffre';

    public const VERSION = 1;

    private const ALGORITHME = 'aes-256-gcm';

    private function __construct(private readonly string $cle) {}

    /** La clé de la configuration ; une erreur claire si elle manque ou n'a pas la bonne taille. */
    public static function depuisConfig(): self
    {
        return self::depuis((string) config('memome.sauvegardes.cle'));
    }

    /** « base64:… », 32 octets : ce que `php artisan memome:cles` écrit dans le .env. */
    public static function depuis(string $valeur): self
    {
        if (trim($valeur) === '') {
            throw new SauvegardeImpossible('La clé des sauvegardes n’est pas réglée (MEMOME_CLE_SAUVEGARDES dans le .env) : php artisan memome:cles la crée.');
        }
        $brute = base64_decode(preg_replace('/^base64:/', '', trim($valeur)) ?? '', true);
        if ($brute === false || strlen($brute) !== 32) {
            throw new SauvegardeImpossible('La clé des sauvegardes (MEMOME_CLE_SAUVEGARDES) doit faire 32 octets, en base64 : php artisan memome:cles en crée une.');
        }

        return new self($brute);
    }

    /** Une clé neuve, au format du .env. */
    public static function nouvelleCle(): string
    {
        return 'base64:'.base64_encode(random_bytes(32));
    }

    /** L'empreinte de la clé : 8 caractères, sans rien dire de la clé elle-même. */
    public function empreinte(): string
    {
        return substr(hash('sha256', 'memome-sauvegardes|'.$this->cle), 0, 8);
    }

    public function chiffrer(string $json, string $exporteLe): string
    {
        $iv = random_bytes(12);
        $entete = ['format' => self::FORMAT, 'version' => self::VERSION, 'exporteLe' => $exporteLe, 'cle' => $this->empreinte()];
        $tag = '';
        $chiffre = openssl_encrypt((string) gzencode($json, 9), self::ALGORITHME, $this->cle, OPENSSL_RAW_DATA, $iv, $tag, self::aad($entete));
        if ($chiffre === false) {
            throw new SauvegardeImpossible('Le chiffrement a échoué (OpenSSL).');
        }

        return (string) json_encode($entete + [
            'chiffrement' => 'AES-256-GCM',
            'compression' => 'gzip',
            'iv' => base64_encode($iv),
            'tag' => base64_encode($tag),
            'donnees' => base64_encode($chiffre),
        ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    }

    /** Le JSON d'origine. Une erreur qui dit pourquoi si le fichier ne se lit pas. */
    public function dechiffrer(string $contenu): string
    {
        $enveloppe = self::enveloppe($contenu);
        if ($enveloppe === null) {
            throw new SauvegardeIllisible('Ce fichier n’est pas une sauvegarde chiffrée de MemoMe.');
        }
        if (($enveloppe['version'] ?? null) !== self::VERSION) {
            throw new SauvegardeIllisible('Cette sauvegarde vient d’une version plus récente de MemoMe.');
        }
        if (($enveloppe['cle'] ?? null) !== $this->empreinte()) {
            throw new SauvegardeIllisible('Cette sauvegarde a été chiffrée avec une autre clé que celle du serveur.');
        }
        $iv = base64_decode((string) ($enveloppe['iv'] ?? ''), true);
        $tag = base64_decode((string) ($enveloppe['tag'] ?? ''), true);
        $donnees = base64_decode((string) ($enveloppe['donnees'] ?? ''), true);
        $entete = [
            'format' => self::FORMAT,
            'version' => self::VERSION,
            'exporteLe' => (string) ($enveloppe['exporteLe'] ?? ''),
            'cle' => $this->empreinte(),
        ];
        $compresse = ($iv === false || $tag === false || $donnees === false || strlen($iv) !== 12 || strlen($tag) !== 16)
            ? false
            : openssl_decrypt($donnees, self::ALGORITHME, $this->cle, OPENSSL_RAW_DATA, $iv, $tag, self::aad($entete));
        $json = $compresse === false ? false : @gzdecode($compresse);
        if ($json === false) {
            throw new SauvegardeIllisible('Cette sauvegarde est abîmée : elle ne se déchiffre pas.');
        }

        return $json;
    }

    /**
     * L'en-tête d'un fichier chiffré (format, date, empreinte…), ou null si ce n'en est pas un.
     *
     * @return array<string, mixed>|null
     */
    public static function enveloppe(string $contenu): ?array
    {
        $lu = json_decode($contenu, true);

        return is_array($lu) && ($lu['format'] ?? null) === self::FORMAT ? $lu : null;
    }

    /** @param  array{format: string, version: int, exporteLe: string, cle: string}  $entete */
    private static function aad(array $entete): string
    {
        return implode('|', $entete);
    }
}
