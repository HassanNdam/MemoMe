<?php

use App\Sauvegardes\Coffre;
use App\Sauvegardes\SauvegardeIllisible;
use App\Sauvegardes\SauvegardeImpossible;

it('chiffre et déchiffre à l’identique, en un JSON qui ne laisse rien lire', function () {
    $coffre = Coffre::depuis(Coffre::nouvelleCle());
    $json = json_encode(['format' => 'memome', 'notes' => [['titre' => 'Payer le loyer de janvier']]]);

    $fichier = $coffre->chiffrer($json, '2027-01-02T02:00:00.000Z');

    expect($fichier)->not->toContain('loyer')
        ->and(Coffre::enveloppe($fichier))->toMatchArray([
            'format' => 'memome-chiffre', 'version' => 1, 'exporteLe' => '2027-01-02T02:00:00.000Z',
            'cle' => $coffre->empreinte(), 'chiffrement' => 'AES-256-GCM', 'compression' => 'gzip',
        ])
        ->and($coffre->dechiffrer($fichier))->toBe($json);
});

it('refuse une sauvegarde faite avec une autre clé, ou retouchée', function () {
    $coffre = Coffre::depuis(Coffre::nouvelleCle());
    $fichier = $coffre->chiffrer('{"format":"memome"}', '2027-01-02T02:00:00.000Z');

    expect(fn () => Coffre::depuis(Coffre::nouvelleCle())->dechiffrer($fichier))
        ->toThrow(SauvegardeIllisible::class, 'une autre clé');

    $date = json_decode($fichier, true);
    $date['exporteLe'] = '2026-12-01T02:00:00.000Z';
    expect(fn () => $coffre->dechiffrer(json_encode($date)))->toThrow(SauvegardeIllisible::class, 'abîmée');

    $donnees = json_decode($fichier, true);
    $donnees['donnees'] = base64_encode(random_bytes(40));
    expect(fn () => $coffre->dechiffrer(json_encode($donnees)))->toThrow(SauvegardeIllisible::class, 'abîmée');

    expect(fn () => $coffre->dechiffrer('{"format":"memome"}'))->toThrow(SauvegardeIllisible::class, 'pas une sauvegarde chiffrée');
});

it('explique une clé absente ou mal formée', function () {
    expect(fn () => Coffre::depuis(''))->toThrow(SauvegardeImpossible::class, 'php artisan memome:cles')
        ->and(fn () => Coffre::depuis('base64:'.base64_encode('trop courte')))->toThrow(SauvegardeImpossible::class, '32 octets');
});
