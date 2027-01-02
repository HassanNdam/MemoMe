<?php

use App\Mail\SauvegardeEchouee;
use App\Models\Backup;
use App\Models\User;
use App\Sauvegardes\Coffre;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    config(['memome.sauvegardes.cle' => Coffre::nouvelleCle()]);
    Storage::fake('local');
    Mail::fake();
});

/** Le contenu déchiffré d'une sauvegarde gardée sur le serveur. */
function relire(Backup $backup): array
{
    return json_decode(Coffre::depuisConfig()->dechiffrer(Storage::disk('local')->get('sauvegardes/'.$backup->fichier)), true);
}

it('fait la sauvegarde de nuit une seule fois, passé 3 h, et la chiffre', function () {
    [$user, $pc] = appareil();
    $this->withToken($pc)->postJson('/api/v1/sync', ['notes' => [element('notes', ['titre' => 'Payer le loyer'])]])->assertOk();

    $this->travelTo(now('Europe/Paris')->setTime(2, 59));
    $this->artisan('memome:sauvegarder --si-besoin')->assertSuccessful();
    expect(Backup::count())->toBe(0);

    $this->travelTo(now('Europe/Paris')->setTime(3, 0));
    $this->artisan('memome:sauvegarder --si-besoin')->assertSuccessful();
    $this->travelTo(now('Europe/Paris')->setTime(3, 5));
    $this->artisan('memome:sauvegarder --si-besoin')->assertSuccessful();

    $backup = Backup::sole();
    expect($backup->only(['declenchee', 'serveur', 'google', 'elements']))
        ->toBe(['declenchee' => 'nuit', 'serveur' => 'ok', 'google' => null, 'elements' => 1])
        ->and($backup->fichier)->toMatch('/^memome-\d{4}-\d{2}-\d{2}-030000\.memome$/')
        ->and(Storage::disk('local')->get('sauvegardes/'.$backup->fichier))->not->toContain('loyer')
        ->and(relire($backup)['notes'][0]['titre'])->toBe('Payer le loyer');
    Mail::assertNothingSent();
});

it('rattrape une nuit où le cron a manqué 3 h', function () {
    appareil();
    $this->travelTo(now('Europe/Paris')->setTime(9, 41));

    $this->artisan('memome:sauvegarder --si-besoin')->assertSuccessful();

    expect(Backup::sole()->declenchee)->toBe('nuit');
});

it('garde les 30 dernières sauvegardes et efface les plus anciennes', function () {
    [$user] = appareil();
    $this->travelTo(now()->subDays(32));
    for ($i = 0; $i < 32; $i++) {
        $this->artisan('memome:sauvegarder')->assertSuccessful();
        $this->travel(1)->days();
    }

    $gardees = Backup::orderBy('created_at')->get();
    expect($gardees)->toHaveCount(30)
        ->and(Storage::disk('local')->files('sauvegardes'))->toHaveCount(30)
        ->and($gardees->every(fn (Backup $b) => Storage::disk('local')->exists('sauvegardes/'.$b->fichier)))->toBeTrue();
});

it('prévient par e-mail quand la sauvegarde de nuit échoue', function () {
    config(['memome.sauvegardes.cle' => '']);
    appareil();

    $this->artisan('memome:sauvegarder --si-besoin')->assertFailed();

    expect(Backup::sole()->only(['serveur', 'fichier']))->toBe(['serveur' => 'echec', 'fichier' => null])
        ->and(Backup::sole()->erreur)->toContain('MEMOME_CLE_SAUVEGARDES');
    Mail::assertSent(SauvegardeEchouee::class, fn (SauvegardeEchouee $m) => $m->hasTo(PROPRIETAIRE)
        && $m->envelope()->subject === 'La sauvegarde de cette nuit a échoué');
});

it('liste les sauvegardes et en fait une à la demande', function () {
    [, $pc] = appareil();

    $this->withToken($pc)->postJson('/api/v1/backups')
        ->assertCreated()
        ->assertJson(['declenchee' => 'manuelle', 'serveur' => 'ok', 'google' => null, 'erreur' => null]);

    $this->withToken($pc)->getJson('/api/v1/backups')
        ->assertOk()
        ->assertJsonPath('cle', true)
        ->assertJsonPath('heure', '03:00')
        ->assertJsonCount(1, 'sauvegardes')
        ->assertJsonPath('google', ['configure' => false, 'relie' => false, 'email' => null, 'dossier' => 'MemoMe', 'erreur' => null])
        ->assertJsonPath('raccourci.actif', false);
});

it('dit pourquoi une sauvegarde à la demande échoue', function () {
    config(['memome.sauvegardes.cle' => '']);
    [, $pc] = appareil();

    $this->withToken($pc)->postJson('/api/v1/backups')
        ->assertStatus(500)
        ->assertJsonPath('serveur', 'echec')
        ->assertJsonPath('message', fn (string $m) => str_contains($m, 'MEMOME_CLE_SAUVEGARDES'));
    $this->withToken($pc)->getJson('/api/v1/backups')->assertJsonPath('cle', false);
});

it('montre l’aperçu d’une sauvegarde du serveur, puis la restaure partout', function () {
    [$user, $pc] = appareil();
    $loyer = element('notes', ['titre' => 'Payer le loyer']);
    $this->withToken($pc)->postJson('/api/v1/sync', [
        'notes' => [$loyer, element('notes', ['supprimeLe' => instant(), 'titre' => 'Jetée'])],
        'lignes' => [element('lignes'), element('lignes', ['ordre' => 1])],
    ])->assertOk();
    $this->withToken($pc)->postJson('/api/v1/backups')->assertCreated();
    $id = Backup::sole()->id;
    // Après la sauvegarde : une note de plus, la note du loyer changée.
    $this->travel(1)->minutes();
    $this->withToken($pc)->postJson('/api/v1/sync', [
        'notes' => [element('notes', ['titre' => 'Après']), [...$loyer, 'titre' => 'Loyer payé', 'modifieLe' => instant()]],
    ])->assertOk();

    $this->withToken($pc)->postJson("/api/v1/backups/{$id}/restore")
        ->assertOk()
        ->assertJsonPath('apercu.sauvegarde', ['notes' => 1, 'corbeille' => 1, 'categories' => 0, 'budgets' => 0, 'lignes' => 2])
        ->assertJsonPath('apercu.actuel', ['notes' => 2, 'corbeille' => 1, 'categories' => 0, 'budgets' => 0, 'lignes' => 2]);
    expect(DB::table('notes')->count())->toBe(3);

    $reponse = $this->withToken($pc)->postJson("/api/v1/backups/{$id}/restore", ['confirmer' => true])->assertOk();

    expect($reponse->json('generation'))->toBe(2)
        ->and($reponse->json('avant.declenchee'))->toBe('restauration')
        ->and(DB::table('notes')->orderBy('titre')->pluck('titre')->all())->toBe(['Jetée', 'Payer le loyer'])
        ->and(DB::table('budget_lines')->count())->toBe(2);
    // L'état d'avant est sauvegardé, et se restaure à son tour.
    expect(collect(relire(Backup::find($reponse->json('avant.id')))['notes'])->pluck('titre')->sort()->values()->all())
        ->toBe(['Après', 'Jetée', 'Loyer payé']);
    // Chaque appareil apprend la nouvelle génération et reçoit la sauvegarde depuis 0.
    $this->app['auth']->forgetGuards();
    $this->withToken($pc)->getJson('/api/v1/sync?depuis=0')->assertJsonPath('generation', 2)->assertJsonCount(2, 'notes');
});

it('restaure un fichier chiffré ou une sauvegarde téléchargée en clair', function () {
    [, $pc] = appareil();
    $sauvegarde = [
        'format' => 'memome', 'version' => 1, 'exporteLe' => instant(),
        'categories' => [element('categories')], 'notes' => [element('notes')], 'budgets' => [], 'lignes' => [], 'dictionnaire' => [],
    ];
    $chiffre = Coffre::depuisConfig()->chiffrer(json_encode($sauvegarde), $sauvegarde['exporteLe']);

    $this->withToken($pc)->postJson('/api/v1/restore', ['fichier' => $chiffre])
        ->assertOk()
        ->assertJsonPath('apercu.exporteLe', $sauvegarde['exporteLe'])
        ->assertJsonPath('apercu.sauvegarde.categories', 1);
    $this->withToken($pc)->postJson('/api/v1/restore', ['fichier' => json_encode($sauvegarde), 'confirmer' => true])
        ->assertOk()
        ->assertJsonPath('generation', 2);

    expect(DB::table('categories')->count())->toBe(1)->and(DB::table('notes')->count())->toBe(1);
});

it('ne remplace rien avec un fichier illisible ou abîmé', function () {
    [, $pc] = appareil();
    $this->withToken($pc)->postJson('/api/v1/sync', ['notes' => [element('notes')]])->assertOk();
    $abimee = ['format' => 'memome', 'version' => 1, 'notes' => [element('notes', ['statut' => 'perdu'])]];
    $autreCle = Coffre::depuis(Coffre::nouvelleCle())->chiffrer('{}', instant());

    $this->withToken($pc)->postJson('/api/v1/restore', ['fichier' => '{"notes":[]}'])
        ->assertStatus(422)->assertJsonPath('message', fn ($m) => str_contains($m, 'pas une sauvegarde de MemoMe'));
    $this->withToken($pc)->postJson('/api/v1/restore', ['fichier' => $autreCle])
        ->assertStatus(422)->assertJsonPath('message', fn ($m) => str_contains($m, 'autre clé'));
    $this->withToken($pc)->postJson('/api/v1/restore', ['fichier' => json_encode($abimee), 'confirmer' => true])
        ->assertStatus(422)->assertJsonPath('message', 'Un élément de cette sauvegarde est abîmé : rien n’a été remplacé.');

    expect(DB::table('notes')->count())->toBe(1)->and(User::sole()->generation)->toBe(1);
});

it('ne restaure pas la sauvegarde d’un autre compte', function () {
    [, $pc] = appareil();
    [$autre, $sien] = appareil(User::factory()->create(), 'Inconnu');
    $this->withToken($sien)->postJson('/api/v1/backups')->assertCreated();
    $this->app['auth']->forgetGuards();

    $this->withToken($pc)->postJson('/api/v1/backups/'.Backup::sole()->id.'/restore')->assertNotFound();
});

it('déchiffre une sauvegarde en ligne de commande', function () {
    appareil();
    $this->artisan('memome:sauvegarder')->assertSuccessful();
    $dossier = sys_get_temp_dir().'/memome-'.uniqid();
    mkdir($dossier);
    $fichier = "{$dossier}/nuit.memome";
    file_put_contents($fichier, Storage::disk('local')->get('sauvegardes/'.Backup::sole()->fichier));

    $this->artisan('memome:dechiffrer', ['fichier' => $fichier])->assertSuccessful();

    expect(json_decode(file_get_contents("{$dossier}/nuit.json"), true))->toMatchArray(['format' => 'memome', 'version' => 1]);
    array_map('unlink', glob("{$dossier}/*"));
    rmdir($dossier);
});
