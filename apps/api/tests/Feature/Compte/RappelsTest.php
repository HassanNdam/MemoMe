<?php

use App\Mail\EcheancesDuMatin;
use App\Models\AbonnementNotifications;
use App\Models\User;
use App\Rappels\EnvoiNotifications;
use Illuminate\Support\Facades\Mail;

/** Un faux service de notifications : garde ce qu'on lui envoie, répond ce qu'on lui dit. */
final class NotificationsFausses implements EnvoiNotifications
{
    /** @var list<array{endpoint: string, message: array<string, string>}> */
    public array $envoyees = [];

    public string $reponse = 'ok';

    public function envoyer(AbonnementNotifications $abonnement, array $message): string
    {
        $this->envoyees[] = ['endpoint' => $abonnement->endpoint, 'message' => $message];

        return $this->reponse;
    }
}

const SERVICE_APPLE = 'https://web.push.apple.com/QGuQyavXutnMH2Bb9';

beforeEach(function () {
    config([
        'app.url' => 'https://memome.exemple.fr',
        'memome.notifications.publique' => 'BCle-publique-de-test',
        'memome.notifications.privee' => 'cle-privee-de-test',
    ]);
    Mail::fake();
    $this->notifications = new NotificationsFausses;
    $this->app->instance(EnvoiNotifications::class, $this->notifications);
    $this->travelTo(now('Europe/Paris')->setDate(2027, 1, 15)->setTime(6, 0));
});

/** Des notes avec et sans échéance, faites, archivées, à la corbeille : seules trois comptent. */
function notesDuMatin(string $jeton, $test): void
{
    $test->withToken($jeton)->postJson('/api/v1/sync', [
        'categories' => [element('categories', ['id' => 'maison', 'nom' => 'Maison'])],
        'notes' => [
            element('notes', ['titre' => 'Payer le loyer', 'echeance' => '2027-01-15', 'categorieId' => 'maison']),
            element('notes', ['titre' => 'Rappeler la banque', 'echeance' => '2027-01-12', 'statut' => 'encours']),
            element('notes', ['titre' => '', 'echeance' => '2027-01-10']),
            element('notes', ['titre' => 'Plus tard', 'echeance' => '2027-01-16']),
            element('notes', ['titre' => 'Déjà fait', 'echeance' => '2027-01-15', 'statut' => 'fait']),
            element('notes', ['titre' => 'Archivée', 'echeance' => '2027-01-15', 'archive' => true]),
            element('notes', ['titre' => 'Jetée', 'echeance' => '2027-01-15', 'supprimeLe' => instant()]),
            element('notes', ['titre' => 'Sans date', 'echeance' => null]),
        ],
    ])->assertOk();
}

function abonner(string $jeton, $test, string $endpoint = SERVICE_APPLE): void
{
    // Le guard garde l'appareil de la requête d'avant : l'oublier, pour abonner le bon.
    app('auth')->forgetGuards();
    $test->withToken($jeton)->postJson('/api/v1/notifications', [
        'endpoint' => $endpoint, 'keys' => ['p256dh' => 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA', 'auth' => 'tBHItJI5svbpez7KI4CCXg'],
    ])->assertCreated();
}

it('envoie le rappel du matin une fois, passé l’heure, par e-mail et en notification', function () {
    [$user, $pc] = appareil();
    notesDuMatin($pc, $this);
    abonner($pc, $this);

    $this->artisan('memome:rappels')->assertSuccessful();
    Mail::assertNothingSent();

    $this->travelTo(now('Europe/Paris')->setTime(7, 30));
    $this->artisan('memome:rappels')->assertSuccessful();
    $this->travelTo(now('Europe/Paris')->setTime(12, 0));
    $this->artisan('memome:rappels')->assertSuccessful();

    Mail::assertSent(EcheancesDuMatin::class, 1);
    Mail::assertSent(EcheancesDuMatin::class, function (EcheancesDuMatin $mail) {
        $mail->assertSeeInHtml('Payer le loyer')
            ->assertSeeInHtml('Maison')
            ->assertSeeInHtml('en retard depuis le 12 janv.')
            ->assertSeeInHtml('Sans titre')
            ->assertSeeInHtml('https://memome.exemple.fr/echeances')
            ->assertDontSeeInHtml('Plus tard')
            ->assertDontSeeInHtml('Déjà fait')
            ->assertDontSeeInHtml('Archivée')
            ->assertDontSeeInHtml('Jetée')
            ->assertSeeInText('Payer le loyer (Maison)');

        return $mail->hasTo(PROPRIETAIRE) && $mail->envelope()->subject === '1 échéance aujourd’hui, 2 en retard';
    });
    expect($this->notifications->envoyees)->toHaveCount(1)
        ->and($this->notifications->envoyees[0]['message'])->toBe([
            'titre' => '1 échéance aujourd’hui, 2 en retard',
            'corps' => 'Payer le loyer, Sans titre, Rappeler la banque',
            'adresse' => '/echeances',
        ]);
});

it('n’envoie rien les jours sans échéance', function () {
    [, $pc] = appareil();
    abonner($pc, $this);
    $this->travelTo(now('Europe/Paris')->setTime(8, 0));

    $this->artisan('memome:rappels')->assertSuccessful();

    Mail::assertNothingSent();
    expect($this->notifications->envoyees)->toBe([])
        ->and(User::sole()->rappels()['traiteLe'])->toBe('2027-01-15');
});

it('suit l’heure choisie et l’e-mail coupé, en gardant la notification', function () {
    [$user, $pc] = appareil();
    notesDuMatin($pc, $this);
    abonner($pc, $this);

    $this->withToken($pc)->putJson('/api/v1/rappels', ['email' => false, 'heure' => '09:15', 'fuseau' => 'America/Guadeloupe'])
        ->assertOk()
        ->assertJson(['email' => false, 'heure' => '09:15', 'fuseau' => 'America/Guadeloupe']);
    // 9 h 30 à Paris : 4 h 30 en Guadeloupe, trop tôt.
    $this->travelTo(now('Europe/Paris')->setTime(9, 30));
    $this->artisan('memome:rappels');
    expect($this->notifications->envoyees)->toBe([]);

    $this->travelTo(now('America/Guadeloupe')->setTime(9, 15));
    $this->artisan('memome:rappels');

    Mail::assertNothingSent();
    expect($this->notifications->envoyees)->toHaveCount(1);
});

it('renvoie le rappel du jour quand l’heure est repoussée plus tard', function () {
    [, $pc] = appareil();
    notesDuMatin($pc, $this);
    $this->travelTo(now('Europe/Paris')->setTime(7, 45));
    $this->artisan('memome:rappels');

    $this->withToken($pc)->putJson('/api/v1/rappels', ['heure' => '18:00'])->assertOk();
    $this->travelTo(now('Europe/Paris')->setTime(18, 0));
    $this->artisan('memome:rappels');

    Mail::assertSent(EcheancesDuMatin::class, 2);
});

it('refuse une heure ou un fuseau qui n’existent pas', function () {
    [, $pc] = appareil();

    $this->withToken($pc)->putJson('/api/v1/rappels', ['heure' => '25:00', 'fuseau' => 'Europe/Nulle-part'])
        ->assertJsonValidationErrors(['heure', 'fuseau']);
});

it('abonne cet appareil aux notifications, et dit s’il l’est', function () {
    [$user, $pc] = appareil();
    [, $iphone] = appareil($user, 'iPhone · Safari');

    $this->withToken($pc)->getJson('/api/v1/rappels')
        ->assertJsonPath('notifications', ['configurees' => true, 'cle' => 'BCle-publique-de-test', 'abonne' => false, 'appareils' => 0])
        ->assertJsonPath('heure', '07:30')
        ->assertJsonPath('email', true);
    abonner($iphone, $this);
    abonner($iphone, $this);

    $this->app['auth']->forgetGuards();
    $this->withToken($pc)->getJson('/api/v1/rappels')->assertJsonPath('notifications.abonne', false)->assertJsonPath('notifications.appareils', 1);
    $this->app['auth']->forgetGuards();
    $this->withToken($iphone)->getJson('/api/v1/rappels')->assertJsonPath('notifications.abonne', true);

    $this->withToken($iphone)->deleteJson('/api/v1/notifications', ['endpoint' => SERVICE_APPLE])->assertNoContent();
    expect(AbonnementNotifications::count())->toBe(0);
});

it('n’envoie qu’aux services de notification des navigateurs', function () {
    [, $pc] = appareil();

    $this->withToken($pc)->postJson('/api/v1/notifications', [
        'endpoint' => 'http://127.0.0.1:8080/interne', 'keys' => ['p256dh' => 'x', 'auth' => 'y'],
    ])->assertJsonValidationErrors(['endpoint' => 'Ce service de notification n’est pas reconnu.']);
    foreach ([
        'https://fcm.googleapis.com/fcm/send/abc',
        'https://updates.push.services.mozilla.com/wpush/v2/abc',
        'https://wns2-par02p.notify.windows.com/w/?token=abc',
        SERVICE_APPLE,
    ] as $endpoint) {
        abonner($pc, $this, $endpoint);
    }
    expect(AbonnementNotifications::count())->toBe(4);
});

it('envoie une notification d’essai à cet appareil seulement', function () {
    [$user, $pc] = appareil();
    [, $iphone] = appareil($user, 'iPhone · Safari');
    abonner($pc, $this, 'https://fcm.googleapis.com/fcm/send/pc');
    $this->app['auth']->forgetGuards();
    abonner($iphone, $this);

    $this->withToken($iphone)->postJson('/api/v1/notifications/essai')->assertOk()->assertJson(['recues' => 1]);

    expect(array_column($this->notifications->envoyees, 'endpoint'))->toBe([SERVICE_APPLE])
        ->and($this->notifications->envoyees[0]['message']['titre'])->toBe('Les notifications marchent');
});

it('oublie un appareil qui s’est désabonné de son côté, ou déconnecté', function () {
    [$user, $pc] = appareil();
    [, $iphone] = appareil($user, 'iPhone · Safari');
    abonner($pc, $this, 'https://fcm.googleapis.com/fcm/send/pc');
    $this->app['auth']->forgetGuards();
    abonner($iphone, $this);
    $this->notifications->reponse = 'expire';

    $this->withToken($iphone)->postJson('/api/v1/notifications/essai')->assertStatus(422);
    expect(AbonnementNotifications::pluck('endpoint')->all())->toBe(['https://fcm.googleapis.com/fcm/send/pc']);

    $this->app['auth']->forgetGuards();
    $id = $user->tokens()->where('name', 'PC · Edge')->value('id');
    $this->withToken($iphone)->deleteJson("/api/v1/me/devices/{$id}")->assertNoContent();
    expect(AbonnementNotifications::count())->toBe(0);
});
