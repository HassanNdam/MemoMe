<?php

use Illuminate\Support\Facades\DB;

it('exporte tout le compte, corbeille comprise, au format des sauvegardes', function () {
    [, $pc] = appareil();
    $jetee = element('notes', ['supprimeLe' => instant(), 'titre' => 'À la corbeille']);
    $this->withToken($pc)->postJson('/api/v1/sync', [
        'notes' => [element('notes'), $jetee],
        'budgets' => [element('budgets')],
    ])->assertOk();

    $reponse = $this->withToken($pc)->getJson('/api/v1/export')->assertOk();

    $reponse->assertJsonPath('format', 'memome')
        ->assertJsonPath('version', 1)
        ->assertJsonCount(2, 'notes')
        ->assertJsonCount(1, 'budgets')
        ->assertJsonPath('categories', [])
        ->assertJsonPath('notes.1.titre', 'À la corbeille');
    expect($reponse->headers->get('Content-Disposition'))
        ->toMatch('/^attachment; filename="memome-\d{4}-\d{2}-\d{2}\.json"$/');
});

it('importe une sauvegarde sans rien doubler, et la relit à l’identique', function () {
    [, $pc] = appareil();
    $sauvegarde = [
        'format' => 'memome', 'version' => 1, 'exporteLe' => instant(),
        'categories' => [element('categories', ['id' => 'jardin'])],
        'notes' => [element('notes'), element('notes', ['archive' => true, 'categorieId' => 'archives'])],
        'budgets' => [element('budgets')],
        'lignes' => array_map(fn ($i) => element('lignes', ['ordre' => $i]), range(0, 599)),
        'dictionnaire' => [],
    ];

    // Plus de 500 éléments : l'import n'a pas la limite d'un envoi de synchronisation.
    $this->withToken($pc)->postJson('/api/v1/import', $sauvegarde)
        ->assertOk()
        ->assertJson(['acceptes' => 604, 'gardes' => 0, 'invalides' => []]);
    $this->withToken($pc)->postJson('/api/v1/import', $sauvegarde)
        ->assertJson(['acceptes' => 0, 'gardes' => 0]);

    expect(DB::table('budget_lines')->count())->toBe(600);
    $export = $this->withToken($pc)->getJson('/api/v1/export')->json();
    expect($export['notes'])->toEqual($sauvegarde['notes'])
        ->and(count($export['lignes']))->toBe(600);
});

it('refuse ce qui n’est pas une sauvegarde de MemoMe', function () {
    [, $pc] = appareil();

    $this->withToken($pc)->postJson('/api/v1/import', ['notes' => []])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['format', 'version']);
    $this->withToken($pc)->postJson('/api/v1/import', ['format' => 'memome', 'version' => 2])
        ->assertJsonValidationErrors('version');
});

it('efface tout sur demande confirmée, et change de génération', function () {
    [$user, $pc] = appareil();
    $this->withToken($pc)->postJson('/api/v1/sync', [
        'notes' => [element('notes')], 'lignes' => [element('lignes')],
    ]);

    $this->withToken($pc)->deleteJson('/api/v1/donnees')->assertStatus(422);
    $this->withToken($pc)->deleteJson('/api/v1/donnees', ['confirmer' => true])
        ->assertOk()
        ->assertJsonPath('generation', 2);

    expect(DB::table('notes')->count() + DB::table('budget_lines')->count())->toBe(0)
        ->and($user->refresh()->generation)->toBe(2)
        // Le compte et ses appareils restent.
        ->and($user->tokens()->count())->toBe(1);
    $this->app['auth']->forgetGuards();
    $this->withToken($pc)->getJson('/api/v1/sync')
        ->assertJsonPath('generation', 2)
        ->assertJsonPath('notes', []);
});
