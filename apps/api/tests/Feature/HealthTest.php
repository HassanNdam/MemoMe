<?php

it("répond ok quand l'API et la base répondent", function () {
    $this->getJson('/api/v1/health')
        ->assertOk()
        ->assertExactJson([
            'status' => 'ok',
            'version' => 'dev',
            'database' => 'ok',
        ]);
});

it('répond 503 quand la base est injoignable', function () {
    config(['database.default' => 'introuvable']);

    $this->getJson('/api/v1/health')
        ->assertStatus(503)
        ->assertJsonPath('status', 'erreur')
        ->assertJsonPath('database', 'erreur');
});

it('affiche la version du paquet de mise en ligne', function () {
    config(['memome.version' => 'v0.1.0']);

    $this->getJson('/api/v1/health')->assertJsonPath('version', 'v0.1.0');
});
