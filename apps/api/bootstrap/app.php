<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Laravel\Sanctum\Exceptions\MissingAbilityException;
use Laravel\Sanctum\Http\Middleware\CheckAbilities;
use Laravel\Sanctum\Http\Middleware\CheckForAnyAbility;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        apiPrefix: 'api/v1',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Les notes arrivent telles qu'elles ont été tapées : ni espaces retirés, ni texte vide
        // changé en null. La synchronisation compare les versions champ pour champ.
        $donnees = fn (Request $request) => $request->is('api/v1/sync', 'api/v1/import', 'api/v1/restore');
        $middleware->trimStrings(except: [$donnees]);
        $middleware->convertEmptyStringsToNull(except: [$donnees]);
        // L'API répond 401 en JSON ; seules les pages vont vers l'écran de connexion de l'appli.
        $middleware->redirectGuestsTo(fn (Request $request) => $request->is('api/*') ? null : '/connexion');
        // Ce qu'un jeton permet : tout pour un appareil (« * »), l'export seul pour le raccourci iPhone.
        $middleware->alias([
            'abilities' => CheckAbilities::class,
            'ability' => CheckForAnyAbility::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
        // Laravel a déjà changé le refus en 403 : on retrouve celui de Sanctum derrière.
        $exceptions->render(fn (AccessDeniedHttpException $e) => $e->getPrevious() instanceof MissingAbilityException
            ? response()->json(['message' => 'Ce jeton ne sert qu’au raccourci iPhone : il ne donne pas accès au reste.'], 403)
            : null);
    })->create();
