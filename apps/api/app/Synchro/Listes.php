<?php

namespace App\Synchro;

use Carbon\CarbonImmutable;
use LogicException;
use Throwable;

/**
 * Les cinq listes de MemoMe et leurs champs, tels que l'appli les envoie (packages/core,
 * domaine/types.ts) et tels que la base les range. Chaque élément porte aussi `id`, `modifieLe`
 * et `supprimeLe`, communs à toutes les listes.
 *
 * La conversion est faite à la main plutôt que par le validateur de Laravel : 2 500 lignes de
 * budget passent en une fois à l'import, et chaque champ doit revenir exactement comme il est parti.
 */
final class Listes
{
    /** Dans l'ordre d'écriture : les catégories avant les notes qu'elles rangent. */
    public const NOMS = ['categories', 'notes', 'budgets', 'lignes', 'dictionnaire'];

    public const TABLES = [
        'categories' => 'categories',
        'notes' => 'notes',
        'budgets' => 'budgets',
        'lignes' => 'budget_lines',
        'dictionnaire' => 'label_dictionary',
    ];

    private const GENRES = ['depense', 'entree', 'epargne', 'mouvement'];

    /**
     * Nom dans le JSON => [colonne, type, options].
     *
     * @var array<string, array<string, array{0: string, 1: string, 2?: array<string, mixed>}>>
     */
    private const CHAMPS = [
        'categories' => [
            'nom' => ['nom', 'texte', ['max' => 120, 'plein' => true]],
            'couleur' => ['couleur', 'couleur'],
            'vue' => ['vue', 'choix', ['parmi' => ['liste', 'tableau', 'argent']]],
            'ordre' => ['ordre', 'entier', ['min' => -1_000_000, 'max' => 1_000_000]],
        ],
        'notes' => [
            'categorieId' => ['categorie_id', 'texte', ['max' => 64, 'plein' => true]],
            'titre' => ['titre', 'texte', ['max' => 1000]],
            'texte' => ['texte', 'texte', ['max' => 1_000_000]],
            'cases' => ['cases', 'cases'],
            'echeance' => ['echeance', 'jour', ['vide' => true]],
            'statut' => ['statut', 'choix', ['parmi' => ['afaire', 'encours', 'fait']]],
            'faitLe' => ['fait_le', 'jour', ['vide' => true]],
            'objectif' => ['objectif', 'booleen'],
            'archive' => ['archive', 'booleen'],
            'sources' => ['sources', 'textes'],
            'creeLe' => ['cree_le', 'instant'],
        ],
        'budgets' => [
            'annee' => ['annee', 'entier', ['min' => 1900, 'max' => 2200]],
            'titre' => ['titre', 'texte', ['max' => 120]],
            'cibles' => ['cibles', 'centimes', ['nombre' => 5]],
            'epargne' => ['epargne', 'entier', ['min' => 0, 'max' => 100_000_000_000]],
            'archive' => ['archive', 'booleen'],
        ],
        'lignes' => [
            'mois' => ['mois', 'mois'],
            'libelle' => ['libelle', 'texte', ['max' => 255, 'plein' => true]],
            'valeur' => ['valeur', 'texte', ['max' => 255]],
            'centimes' => ['centimes', 'entier', ['min' => -100_000_000_000, 'max' => 100_000_000_000]],
            'fcfa' => ['fcfa', 'entier', ['min' => -100_000_000_000_000, 'max' => 100_000_000_000_000]],
            'genre' => ['genre', 'choix', ['parmi' => self::GENRES]],
            'groupe' => ['groupe', 'entier', ['min' => 0, 'max' => 9]],
            'ordre' => ['ordre', 'entier', ['min' => 0, 'max' => 1_000_000]],
        ],
        'dictionnaire' => [
            'rubrique' => ['rubrique', 'choix', ['parmi' => ['entree', 'depense']]],
            'cle' => ['cle', 'texte', ['max' => 191, 'plein' => true]],
            'genre' => ['genre', 'choix', ['parmi' => self::GENRES]],
            'groupe' => ['groupe', 'entier', ['min' => 0, 'max' => 9]],
        ],
    ];

    public static function table(string $liste): string
    {
        return self::TABLES[$liste];
    }

    /**
     * Un élément reçu (JSON décodé) devient une ligne de la table, prête à écrire.
     * Lève ElementInvalide avec le champ fautif.
     *
     * @return array<string, mixed>
     */
    public static function versLigne(string $liste, mixed $element): array
    {
        if (! is_array($element) || array_is_list($element)) {
            throw new ElementInvalide('un élément doit être un objet');
        }
        $id = $element['id'] ?? null;
        if (! is_string($id) || $id === '' || mb_strlen($id) > 64) {
            throw new ElementInvalide('id : texte de 1 à 64 caractères');
        }
        $ligne = [
            'id' => $id,
            'modifie_le' => self::lire('modifieLe', $element, 'instant', []),
            'supprime_le' => self::lire('supprimeLe', $element, 'instant', ['vide' => true]),
        ];
        foreach (self::CHAMPS[$liste] as $champ => $definition) {
            [$colonne, $type] = $definition;
            $ligne[$colonne] = self::lire($champ, $element, $type, $definition[2] ?? []);
        }

        return $ligne;
    }

    /**
     * Une ligne de la table redevient l'élément que l'appli connaît, champ pour champ.
     *
     * @param  array<string, mixed>|object  $ligne
     * @return array<string, mixed>
     */
    public static function versElement(string $liste, array|object $ligne): array
    {
        $l = (array) $ligne;
        $element = [
            'id' => (string) $l['id'],
            'modifieLe' => self::instantJson($l['modifie_le']),
            'supprimeLe' => $l['supprime_le'] === null ? null : self::instantJson($l['supprime_le']),
        ];
        foreach (self::CHAMPS[$liste] as $champ => [$colonne, $type]) {
            $element[$champ] = self::ecrire($l[$colonne], $type);
        }

        return $element;
    }

    /** Un instant de la base (« 2027-01-15 08:30:00.000 ») sous une forme comparable. */
    public static function instantBase(string $valeur): string
    {
        return CarbonImmutable::parse($valeur, 'UTC')->format('Y-m-d H:i:s.v');
    }

    private static function instantJson(string $valeur): string
    {
        return CarbonImmutable::parse($valeur, 'UTC')->format('Y-m-d\TH:i:s.v\Z');
    }

    /**
     * @param  array<string, mixed>  $element
     * @param  array<string, mixed>  $o
     */
    private static function lire(string $champ, array $element, string $type, array $o): mixed
    {
        if (! array_key_exists($champ, $element)) {
            throw new ElementInvalide("{$champ} : manquant");
        }
        $v = $element[$champ];
        if ($v === null && ($o['vide'] ?? false)) {
            return null;
        }
        $refus = fn (string $attendu) => new ElementInvalide("{$champ} : {$attendu}");

        return match ($type) {
            'texte' => is_string($v) && mb_strlen($v) <= $o['max'] && (! ($o['plein'] ?? false) || trim($v) !== '')
                ? $v : throw $refus("texte de {$o['max']} caractères au plus"),
            'entier' => is_int($v) && $v >= $o['min'] && $v <= $o['max']
                ? $v : throw $refus("entier de {$o['min']} à {$o['max']}"),
            'booleen' => is_bool($v) ? $v : throw $refus('true ou false'),
            'choix' => is_string($v) && in_array($v, $o['parmi'], true)
                ? $v : throw $refus(implode(', ', $o['parmi'])),
            'couleur' => is_string($v) && preg_match('/^#[0-9a-fA-F]{3,8}$/', $v) === 1
                ? $v : throw $refus('couleur comme #3F72AF'),
            'mois' => is_string($v) && preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $v) === 1
                ? $v : throw $refus('mois comme 2027-01'),
            'jour' => self::jour($v) ?? throw $refus('jour comme 2027-01-15'),
            'instant' => self::instant($v) ?? throw $refus('instant ISO 8601, comme 2027-01-15T08:30:00.000Z'),
            'cases' => self::json(self::cases($v) ?? throw $refus('liste de { texte, faite }')),
            'textes' => self::json(self::textes($v) ?? throw $refus('liste de textes')),
            'centimes' => self::json(self::centimes($v, $o['nombre']) ?? throw $refus("{$o['nombre']} montants en centimes")),
            default => throw new LogicException("Type de champ inconnu : {$type}"),
        };
    }

    private static function ecrire(mixed $v, string $type): mixed
    {
        return match ($type) {
            'entier' => (int) $v,
            'booleen' => (bool) $v,
            'jour' => $v === null ? null : substr((string) $v, 0, 10),
            'instant' => self::instantJson((string) $v),
            'cases', 'textes', 'centimes' => json_decode((string) $v, true),
            default => $v,
        };
    }

    private static function jour(mixed $v): ?string
    {
        if (! is_string($v) || preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $v, $m) !== 1) {
            return null;
        }

        return checkdate((int) $m[2], (int) $m[3], (int) $m[1]) ? $v : null;
    }

    private static function instant(mixed $v): ?string
    {
        $iso = '/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/';
        if (! is_string($v) || preg_match($iso, $v) !== 1) {
            return null;
        }
        try {
            return CarbonImmutable::parse($v)->utc()->format('Y-m-d H:i:s.v');
        } catch (Throwable) {
            return null;
        }
    }

    /** @return list<array{texte: string, faite: bool}>|null */
    private static function cases(mixed $v): ?array
    {
        if (! is_array($v) || ! array_is_list($v)) {
            return null;
        }
        $cases = [];
        foreach ($v as $c) {
            if (! is_array($c) || ! is_string($c['texte'] ?? null) || ! is_bool($c['faite'] ?? null)
                || mb_strlen($c['texte']) > 1000) {
                return null;
            }
            $cases[] = ['texte' => $c['texte'], 'faite' => $c['faite']];
        }

        return $cases;
    }

    /** @return list<string>|null */
    private static function textes(mixed $v): ?array
    {
        if (! is_array($v) || ! array_is_list($v)) {
            return null;
        }
        foreach ($v as $t) {
            if (! is_string($t) || mb_strlen($t) > 200) {
                return null;
            }
        }

        return $v;
    }

    /** @return list<int>|null */
    private static function centimes(mixed $v, int $nombre): ?array
    {
        if (! is_array($v) || ! array_is_list($v) || count($v) !== $nombre) {
            return null;
        }
        foreach ($v as $c) {
            if (! is_int($c) || $c < 0 || $c > 100_000_000_000) {
                return null;
            }
        }

        return $v;
    }

    private static function json(mixed $v): string
    {
        return json_encode($v, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    }
}
