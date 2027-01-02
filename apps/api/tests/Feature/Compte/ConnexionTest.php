<?php

use App\Mail\CodeDeConnexion;
use App\Models\LoginCode;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

beforeEach(function () {
    config(['memome.proprietaire' => PROPRIETAIRE, 'app.url' => 'https://memome.exemple.fr']);
    Mail::fake();
});

/** Demande un code et renvoie l'e-mail envoyé. */
function demanderCode(string $email = PROPRIETAIRE): CodeDeConnexion
{
    test()->postJson('/api/v1/auth/code', ['email' => $email])->assertStatus(202);
    $envoye = null;
    Mail::assertSent(CodeDeConnexion::class, function (CodeDeConnexion $mail) use (&$envoye) {
        $envoye = $mail;

        return true;
    });

    return $envoye;
}

it('envoie un e-mail avec un code et un lien au propriétaire, et crée son compte', function () {
    $mail = demanderCode('  Moi@Exemple.FR ');

    expect($mail->code)->toMatch('/^\d{6}$/')
        ->and($mail->lien)->toStartWith('https://memome.exemple.fr/connexion?lien=')
        ->and($mail->minutes)->toBe(10)
        ->and($mail->hasTo(PROPRIETAIRE))->toBeTrue()
        ->and($mail->envelope()->subject)->toBe("Ton code MemoMe : {$mail->code}");
    expect(User::where('email', PROPRIETAIRE)->exists())->toBeTrue();
    // Rien en clair dans la base.
    $demande = LoginCode::sole();
    expect($demande->code_hash)->not->toContain($mail->code)
        ->and($demande->lien_hash)->toBe(hash('sha256', Str::after($mail->lien, 'lien=')));
    $html = $mail->render();
    expect($html)->toContain($mail->code)->toContain('Ouvrir MemoMe')->toContain('#F2C230');
});

it('répond pareil à une autre adresse, sans rien envoyer ni créer', function () {
    $this->postJson('/api/v1/auth/code', ['email' => 'autre@exemple.fr'])
        ->assertStatus(202)
        ->assertJsonPath('message', 'Si cette adresse est la tienne, un e-mail vient de partir.');

    Mail::assertNothingSent();
    expect(User::count())->toBe(0);
});

it('n’envoie rien tant que l’adresse du propriétaire n’est pas réglée', function () {
    config(['memome.proprietaire' => '']);

    $this->postJson('/api/v1/auth/code', ['email' => PROPRIETAIRE])->assertStatus(202);

    Mail::assertNothingSent();
});

it('refuse une adresse mal écrite', function () {
    $this->postJson('/api/v1/auth/code', ['email' => 'pas une adresse'])
        ->assertStatus(422)
        ->assertJsonValidationErrors('email');
});

it('ouvre la session de l’appareil avec le code, pour un an', function () {
    $mail = demanderCode();

    $reponse = $this->postJson('/api/v1/auth/verify', [
        'email' => PROPRIETAIRE, 'code' => $mail->code, 'appareil' => 'iPhone · Safari',
    ])->assertOk();

    $reponse->assertJsonPath('appareil.nom', 'iPhone · Safari')
        ->assertJsonPath('compte.email', PROPRIETAIRE);
    $user = User::sole();
    $jeton = $user->tokens()->sole();
    expect($jeton->expires_at->diffInDays(now()->addYear()))->toBeLessThan(1)
        ->and(LoginCode::count())->toBe(0)
        ->and($user->email_verified_at)->not->toBeNull();

    $this->withToken($reponse->json('jeton'))->getJson('/api/v1/me')
        ->assertOk()
        ->assertJsonPath('email', PROPRIETAIRE)
        ->assertJsonPath('appareil', $jeton->id);
});

it('ouvre la session avec le lien de l’e-mail', function () {
    $mail = demanderCode();

    $this->postJson('/api/v1/auth/verify', ['lien' => Str::after($mail->lien, 'lien=')])
        ->assertOk()
        ->assertJsonPath('appareil.nom', 'Appareil');

    // Le lien ne sert qu'une fois.
    $this->postJson('/api/v1/auth/verify', ['lien' => Str::after($mail->lien, 'lien=')])
        ->assertStatus(422)
        ->assertJsonValidationErrors('lien');
});

it('compte les essais : 5, puis il faut un nouveau code', function () {
    $mail = demanderCode();
    $faux = $mail->code === '000000' ? '111111' : '000000';

    $this->postJson('/api/v1/auth/verify', ['email' => PROPRIETAIRE, 'code' => $faux])
        ->assertStatus(422)
        ->assertJsonPath('errors.code.0', 'Code incorrect. Encore 4 essais.');
    foreach ([3, 2] as $restants) {
        $this->postJson('/api/v1/auth/verify', ['email' => PROPRIETAIRE, 'code' => $faux])
            ->assertJsonPath('errors.code.0', "Code incorrect. Encore {$restants} essais.");
    }
    $this->postJson('/api/v1/auth/verify', ['email' => PROPRIETAIRE, 'code' => $faux])
        ->assertJsonPath('errors.code.0', 'Code incorrect. Plus qu’un essai.');
    $this->postJson('/api/v1/auth/verify', ['email' => PROPRIETAIRE, 'code' => $faux])
        ->assertJsonPath('errors.code.0', 'Trop d’essais. Demande un nouveau code.');

    // Même le bon code ne passe plus.
    $this->postJson('/api/v1/auth/verify', ['email' => PROPRIETAIRE, 'code' => $mail->code])
        ->assertStatus(422)
        ->assertJsonPath('errors.code.0', 'Ce code n’est plus valable. Demande un nouveau code.');
});

it('refuse un code expiré, un ancien code et le code d’une autre adresse', function () {
    $ancien = demanderCode();
    Mail::fake();
    $nouveau = demanderCode();
    if ($ancien->code !== $nouveau->code) {
        $this->postJson('/api/v1/auth/verify', ['email' => PROPRIETAIRE, 'code' => $ancien->code])
            ->assertStatus(422);
    }
    $this->postJson('/api/v1/auth/verify', ['email' => 'autre@exemple.fr', 'code' => $nouveau->code])
        ->assertStatus(422)
        ->assertJsonValidationErrors('code');

    $this->travel(11)->minutes();
    $this->postJson('/api/v1/auth/verify', ['email' => PROPRIETAIRE, 'code' => $nouveau->code])
        ->assertStatus(422)
        ->assertJsonPath('errors.code.0', 'Ce code n’est plus valable. Demande un nouveau code.');
    $this->postJson('/api/v1/auth/verify', ['lien' => Str::after($nouveau->lien, 'lien=')])
        ->assertStatus(422);
});

it('exige un code à 6 chiffres ou un lien', function () {
    $this->postJson('/api/v1/auth/verify', [])->assertStatus(422)->assertJsonValidationErrors(['code', 'lien']);
    $this->postJson('/api/v1/auth/verify', ['email' => PROPRIETAIRE, 'code' => '12a456'])
        ->assertJsonValidationErrors('code');
});

it('limite les demandes de code à 5 par quart d’heure', function () {
    foreach (range(1, 5) as $i) {
        $this->postJson('/api/v1/auth/code', ['email' => PROPRIETAIRE])->assertStatus(202);
    }
    $this->postJson('/api/v1/auth/code', ['email' => PROPRIETAIRE])
        ->assertStatus(429)
        ->assertJsonPath('message', 'Trop de demandes. Réessaie dans quelques minutes.');
});

it('se déconnecte : le jeton de l’appareil ne sert plus', function () {
    [, $jeton] = appareil();

    $this->withToken($jeton)->postJson('/api/v1/auth/logout')->assertNoContent();

    $this->app['auth']->forgetGuards();
    $this->withToken($jeton)->getJson('/api/v1/me')->assertUnauthorized();
});

it('refuse l’API sans jeton, en JSON, même sans en-tête Accept', function () {
    $this->get('/api/v1/me')->assertUnauthorized()->assertHeader('Content-Type', 'application/json');
    $this->getJson('/api/v1/sync')->assertUnauthorized();
});

it('refuse un jeton expiré', function () {
    $user = User::factory()->create(['email' => PROPRIETAIRE]);
    $jeton = $user->createToken('Vieux PC', ['*'], now()->subDay())->plainTextToken;

    $this->withToken($jeton)->getJson('/api/v1/me')->assertUnauthorized();
});

it('garde le compte et ses données quand l’adresse du propriétaire change', function () {
    [$user, $jeton] = appareil();
    $this->withToken($jeton)->postJson('/api/v1/sync', ['notes' => [element('notes')]])->assertOk();
    config(['memome.proprietaire' => 'nouvelle@exemple.fr']);

    $this->postJson('/api/v1/auth/code', ['email' => 'nouvelle@exemple.fr'])->assertStatus(202);

    Mail::assertSent(CodeDeConnexion::class, fn (CodeDeConnexion $m) => $m->hasTo('nouvelle@exemple.fr'));
    expect(User::count())->toBe(1)
        ->and($user->refresh()->email)->toBe('nouvelle@exemple.fr')
        ->and(DB::table('notes')->where('user_id', $user->id)->count())->toBe(1)
        ->and($user->tokens()->count())->toBe(1);
});

it('ne touche à aucun compte quand il y en a déjà plusieurs', function () {
    User::factory()->count(2)->create();
    config(['memome.proprietaire' => 'nouvelle@exemple.fr']);

    $this->postJson('/api/v1/auth/code', ['email' => 'nouvelle@exemple.fr'])->assertStatus(202);

    expect(User::count())->toBe(3)
        ->and(User::where('email', 'nouvelle@exemple.fr')->exists())->toBeTrue();
});

it('note dans le journal, adresse masquée, un code demandé pour une autre adresse', function () {
    Log::spy();

    $this->postJson('/api/v1/auth/code', ['email' => 'autre@exemple.fr'])->assertStatus(202);

    Log::shouldHaveReceived('info')
        ->withArgs(fn (string $message) => str_contains($message, 'a•••@exemple.fr') && ! str_contains($message, 'autre@'))
        ->once();
    Mail::assertNothingSent();
});
