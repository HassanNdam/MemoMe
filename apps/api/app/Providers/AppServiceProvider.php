<?php

namespace App\Providers;

use App\Http\Controllers\DocumentationController;
use App\Models\User;
use App\Rappels\EnvoiNotifications;
use App\Rappels\EnvoiWebPush;
use Dedoc\Scramble\Scramble;
use Dedoc\Scramble\Support\Generator\OpenApi;
use Dedoc\Scramble\Support\Generator\SecurityScheme;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(EnvoiNotifications::class, EnvoiWebPush::class);
    }

    public function boot(): void
    {
        $tropDeDemandes = fn () => response()->json([
            'message' => 'Trop de demandes. Réessaie dans quelques minutes.',
        ], 429);

        // 5 demandes de code par 15 minutes, par adresse IP et par adresse e-mail.
        RateLimiter::for('code', fn (Request $request) => [
            Limit::perMinutes(15, 5)->by('ip:'.$request->ip())->response($tropDeDemandes),
            Limit::perMinutes(15, 5)
                ->by('email:'.Str::lower(trim((string) $request->input('email'))))
                ->response($tropDeDemandes),
        ]);
        // Le code lui-même n'a que 5 essais ; ceci freine seulement les essais de liens au hasard.
        RateLimiter::for('verification', fn (Request $request) => Limit::perMinute(20)
            ->by('ip:'.$request->ip())
            ->response($tropDeDemandes));

        // Le raccourci iPhone passe une fois par soir : 30 par heure laissent de la marge aux essais.
        RateLimiter::for('raccourci', fn (Request $request) => Limit::perHour(30)
            ->by('jeton:'.$request->user()?->currentAccessToken()?->getKey())
            ->response($tropDeDemandes));
        // Une sauvegarde ou une notification d'essai à la demande : 10 par heure.
        RateLimiter::for('sauvegardes', fn (Request $request) => Limit::perHour(10)
            ->by('compte:'.$request->user()?->getKey())
            ->response($tropDeDemandes));

        // La documentation : ouverte en local, sinon réservée à la session ouverte par POST /auth/docs.
        Gate::define('viewApiDocs', fn (?User $user = null) => (int) session(DocumentationController::CLE, 0) > now()->getTimestamp());

        Scramble::configure()->withDocumentTransformers(function (OpenApi $openApi) {
            $openApi->secure(SecurityScheme::http('bearer'));
        });
    }
}
