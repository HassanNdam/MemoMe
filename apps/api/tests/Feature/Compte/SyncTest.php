<?php

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;

/** Envoie des changements depuis un appareil. */
function envoyer(string $jeton, array $listes, ?int $generation = null): TestResponse
{
    app('auth')->forgetGuards();

    return test()->withToken($jeton)->postJson('/api/v1/sync', ['generation' => $generation, ...$listes]);
}

/** Reçoit les changements après la révision donnée. */
function recevoir(string $jeton, int $depuis = 0): TestResponse
{
    app('auth')->forgetGuards();

    return test()->withToken($jeton)->getJson("/api/v1/sync?depuis={$depuis}");
}

it('enregistre tout ce qu’un appareil envoie et le rend tel quel à l’autre', function () {
    [$user, $pc] = appareil();
    [, $iphone] = appareil($user, 'iPhone');
    $listes = [
        'categories' => [element('categories', ['id' => 'jardin'])],
        'notes' => [element('notes', ['categorieId' => 'jardin'])],
        'budgets' => [element('budgets', ['id' => 'budget-2027'])],
        'lignes' => [element('lignes')],
        'dictionnaire' => [element('dictionnaire', ['id' => 'depense:taxi'])],
    ];

    envoyer($pc, $listes)->assertOk()->assertJson([
        'generation' => 1, 'acceptes' => 5, 'refuses' => [], 'invalides' => [],
    ]);

    $recu = recevoir($iphone)->assertOk();
    $recu->assertJsonPath('generation', 1)->assertJsonPath('curseur', 5)->assertJsonPath('encore', false);
    foreach ($listes as $liste => $elements) {
        expect($recu->json($liste))->toEqual($elements);
    }
    // Rien de plus après le curseur.
    recevoir($iphone, 5)->assertJsonPath('curseur', 5)->assertJsonPath('notes', []);
});

it('garde le texte d’une note tel qu’il a été tapé, espaces et texte vide compris', function () {
    [, $pc] = appareil();
    $note = element('notes', ['texte' => '', 'titre' => '  Espaces  ']);

    envoyer($pc, ['notes' => [$note]])->assertOk();

    expect(recevoir($pc)->json('notes.0'))->toMatchArray(['texte' => '', 'titre' => '  Espaces  ']);
});

it('fait gagner la version la plus récente, et le serveur à égalité', function () {
    [$user, $pc] = appareil();
    [, $iphone] = appareil($user, 'iPhone');
    $note = element('notes', ['titre' => 'Version du PC', 'modifieLe' => instant(0)]);
    envoyer($pc, ['notes' => [$note]])->assertOk();

    // Plus récente : elle remplace.
    $recente = [...$note, 'titre' => 'Version de l’iPhone', 'modifieLe' => instant(5)];
    envoyer($iphone, ['notes' => [$recente]])->assertJsonPath('acceptes', 1);

    // Plus ancienne : refusée, l'appareil reçoit la version du serveur.
    $ancienne = [...$note, 'titre' => 'Vieille version', 'modifieLe' => instant(2)];
    envoyer($pc, ['notes' => [$ancienne]])
        ->assertJsonPath('acceptes', 0)
        ->assertJsonPath('refuses.notes.0.titre', 'Version de l’iPhone');

    // Même date, contenu différent : le serveur garde la sienne.
    $egale = [...$recente, 'titre' => 'Autre contenu'];
    envoyer($pc, ['notes' => [$egale]])->assertJsonPath('refuses.notes.0.titre', 'Version de l’iPhone');

    // Même date, même contenu : rien à dire.
    envoyer($pc, ['notes' => [$recente]])->assertJsonPath('acceptes', 0)->assertJsonPath('refuses', []);

    expect(DB::table('notes')->count())->toBe(1)
        ->and(DB::table('notes')->value('titre'))->toBe('Version de l’iPhone');
});

it('ne crée jamais de doublon, même en rejouant le même envoi', function () {
    [, $pc] = appareil();
    $lignes = [element('lignes', ['id' => 'a']), element('lignes', ['id' => 'b'])];

    envoyer($pc, ['lignes' => $lignes])->assertJsonPath('acceptes', 2);
    envoyer($pc, ['lignes' => $lignes])->assertJsonPath('acceptes', 0);
    // Deux versions du même élément dans un envoi : la plus récente compte.
    envoyer($pc, ['lignes' => [
        [...$lignes[0], 'libelle' => 'Récente', 'modifieLe' => instant(9)],
        [...$lignes[0], 'libelle' => 'Moins récente', 'modifieLe' => instant(4)],
    ]])->assertJsonPath('acceptes', 1);

    expect(DB::table('budget_lines')->count())->toBe(2)
        ->and(DB::table('budget_lines')->where('id', 'a')->value('libelle'))->toBe('Récente');
});

it('propage une suppression comme une autre version', function () {
    [$user, $pc] = appareil();
    [, $iphone] = appareil($user, 'iPhone');
    $note = element('notes');
    envoyer($pc, ['notes' => [$note]]);
    $curseur = recevoir($iphone)->json('curseur');

    envoyer($pc, ['notes' => [[...$note, 'supprimeLe' => instant(3), 'modifieLe' => instant(3)]]]);

    $recu = recevoir($iphone, $curseur);
    expect($recu->json('notes'))->toHaveCount(1)
        ->and($recu->json('notes.0.supprimeLe'))->toBe(instant(3));
});

it('envoie par pages, dans l’ordre des révisions, sans rien sauter', function () {
    config(['memome.synchro.page' => 3]);
    [, $pc] = appareil();
    envoyer($pc, [
        'categories' => [element('categories', ['id' => 'c1']), element('categories', ['id' => 'c2'])],
        'notes' => [element('notes', ['id' => 'n1']), element('notes', ['id' => 'n2'])],
        'lignes' => [element('lignes', ['id' => 'l1'])],
    ]);

    $vus = [];
    $curseur = 0;
    $pages = 0;
    do {
        $page = recevoir($pc, $curseur)->assertOk();
        foreach (['categories', 'notes', 'lignes'] as $liste) {
            foreach ($page->json($liste) as $e) {
                $vus[] = $e['id'];
            }
        }
        $curseur = $page->json('curseur');
        $pages++;
    } while ($page->json('encore'));

    expect($vus)->toEqualCanonicalizing(['c1', 'c2', 'n1', 'n2', 'l1'])
        ->and($pages)->toBe(2)
        ->and($curseur)->toBe(5);
});

it('met de côté les éléments illisibles et garde les autres', function (string $liste, array $champs, string $raison) {
    [, $pc] = appareil();
    $bon = element($liste);
    $mauvais = element($liste, ['id' => 'mauvais', ...$champs]);

    $reponse = envoyer($pc, [$liste => [$bon, $mauvais]])->assertOk();

    $reponse->assertJsonPath('acceptes', 1)
        ->assertJsonPath('invalides.0.liste', $liste)
        ->assertJsonPath('invalides.0.id', 'mauvais');
    expect($reponse->json('invalides.0.raison'))->toContain($raison);
})->with([
    'titre trop long' => ['notes', ['titre' => str_repeat('a', 1001)], 'titre'],
    'statut inconnu' => ['notes', ['statut' => 'peut-etre'], 'statut'],
    'jour impossible' => ['notes', ['echeance' => '2027-02-30'], 'echeance'],
    'cases mal faites' => ['notes', ['cases' => [['texte' => 'x']]], 'cases'],
    'date illisible' => ['notes', ['modifieLe' => 'hier'], 'modifieLe'],
    'champ manquant' => ['categories', ['nom' => null], 'nom'],
    'couleur' => ['categories', ['couleur' => 'rouge'], 'couleur'],
    'quatre cibles' => ['budgets', ['cibles' => [1, 2, 3, 4]], 'cibles'],
    'mois faux' => ['lignes', ['mois' => '2027-13'], 'mois'],
    'montant décimal' => ['lignes', ['centimes' => 12.5], 'centimes'],
    'genre inconnu' => ['dictionnaire', ['genre' => 'don'], 'genre'],
]);

it('refuse un élément sans identifiant, ou qui n’est pas un objet', function () {
    [, $pc] = appareil();

    $reponse = envoyer($pc, ['notes' => [element('notes', ['id' => '']), 'texte', [1, 2]]]);

    expect(collect($reponse->json('invalides'))->pluck('raison')->all())->toBe([
        'id : texte de 1 à 64 caractères',
        'un élément doit être un objet',
        'un élément doit être un objet',
    ]);
});

it('refuse plus de 500 éléments en un envoi', function () {
    config(['memome.synchro.lot' => 2]);
    [, $pc] = appareil();

    envoyer($pc, ['lignes' => [element('lignes'), element('lignes'), element('lignes')]])->assertStatus(413);
    expect(DB::table('budget_lines')->count())->toBe(0);
});

it('refuse l’envoi d’un appareil qui n’a pas vu l’effacement', function () {
    [$user, $pc] = appareil();
    DB::table('users')->where('id', $user->id)->update(['generation' => 2]);

    envoyer($pc, ['notes' => [element('notes')]], generation: 1)
        ->assertStatus(409)
        ->assertJsonPath('generation', 2);
    expect(DB::table('notes')->count())->toBe(0);
});

it('garde les données de chaque compte à part', function () {
    [, $moi] = appareil();
    [, $autre] = appareil(User::factory()->create(), 'Autre');
    envoyer($moi, ['categories' => [element('categories', ['id' => 'notes', 'nom' => 'À moi'])]]);
    envoyer($autre, ['categories' => [element('categories', ['id' => 'notes', 'nom' => 'À lui'])]])
        ->assertJsonPath('acceptes', 1);

    expect(recevoir($moi)->json('categories.0.nom'))->toBe('À moi')
        ->and(recevoir($autre)->json('categories.0.nom'))->toBe('À lui');
});

it('distingue les majuscules dans les identifiants', function () {
    [, $pc] = appareil();

    envoyer($pc, ['categories' => [
        element('categories', ['id' => 'Famille']),
        element('categories', ['id' => 'famille']),
    ]])->assertJsonPath('acceptes', 2);
});
