<?php

namespace App\Http\Controllers;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * Ouvre la documentation de l'API dans le navigateur (adresse signée donnée par POST /auth/docs) :
 * la session du navigateur y a accès pendant deux heures.
 */
final class DocumentationController
{
    public const CLE = 'docs_api_jusqua';

    public function __invoke(Request $request): RedirectResponse
    {
        $request->session()->put(self::CLE, now()->addHours(2)->getTimestamp());

        return redirect('/docs/api');
    }
}
