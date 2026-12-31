<!DOCTYPE html>
{{-- Page de maintenance (php artisan down --render="errors::503"). Autonome : aucun fichier externe,
     car elle est rendue d'avance et reste servie pendant que les fichiers sont remplacés. --}}
<html lang="fr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="robots" content="noindex, nofollow">
    <meta http-equiv="refresh" content="15">
    <meta name="theme-color" content="#F4F3EF" media="(prefers-color-scheme: light)">
    <meta name="theme-color" content="#121211" media="(prefers-color-scheme: dark)">
    <title>MemoMe · Mise à jour en cours</title>
    <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath d='M6 3h14l8 8v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z' fill='%23F2C230'/%3E%3Cpath d='M20 3v6a2 2 0 0 0 2 2h6' fill='%23D9A514'/%3E%3Cpath d='M9 16h12M9 21h8' stroke='%231B1A17' stroke-width='2.4' stroke-linecap='round'/%3E%3C/svg%3E">
    <script>
        try {
            var t = localStorage.getItem('memome-theme');
            if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
        } catch (e) {}
    </script>
    <style>
        :root {
            --encre: #1B1A17; --gris: #6B675F; --ligne: #E4E1DA; --fond: #F4F3EF; --surface: #FFFFFF;
            --accent-pale: #FBF0CC; --accent-texte: #7A5800;
            --texte: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, system-ui, sans-serif;
            --titre: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, system-ui, sans-serif;
            color-scheme: light;
        }
        /* Sombre comme l'appareil, ou comme le thème choisi dans les réglages de l'appli (même origine, même clé). */
        @media (prefers-color-scheme: dark) {
            :root:not([data-theme="light"]) {
                --encre: #EDEBE6; --gris: #A39E94; --ligne: #2E2D29; --fond: #121211; --surface: #1C1B19;
                --accent-pale: #35300F; --accent-texte: #F2CE5C;
                color-scheme: dark;
            }
        }
        :root[data-theme="dark"] {
            --encre: #EDEBE6; --gris: #A39E94; --ligne: #2E2D29; --fond: #121211; --surface: #1C1B19;
            --accent-pale: #35300F; --accent-texte: #F2CE5C;
            color-scheme: dark;
        }
        * { box-sizing: border-box }
        html, body { margin: 0; min-height: 100% }
        body {
            min-height: 100dvh; display: grid; place-items: center;
            padding: max(24px, env(safe-area-inset-top)) 20px max(24px, env(safe-area-inset-bottom));
            background: var(--fond); color: var(--encre);
            font: 400 1.125rem/1.5 var(--texte); -webkit-font-smoothing: antialiased;
        }
        main { width: 100%; max-width: 30rem }
        .marque { display: flex; align-items: center; gap: 8px; font: 600 17px/1 var(--titre) }
        .marque svg { width: 24px; height: 24px; flex: none }
        h1 { font: 700 2rem/1.15 var(--titre); letter-spacing: -.015em; margin: 40px 0 8px; text-wrap: balance }
        p { margin: 0; color: var(--gris) }
        .etat {
            margin-top: 28px; display: flex; align-items: center; justify-content: space-between; gap: 16px;
            min-height: 56px; padding: 0 16px; border: 1px solid var(--ligne); border-radius: 16px;
            background: var(--surface); font-size: 1rem; color: var(--encre);
        }
        .puce {
            border-radius: 999px; padding: 2px 10px; font-size: .875rem; font-weight: 500;
            background: var(--accent-pale); color: var(--accent-texte); white-space: nowrap;
        }
    </style>
</head>
<body>
    <main>
        <div class="marque">
            <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M6 3h14l8 8v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" fill="#F2C230"/><path d="M20 3v6a2 2 0 0 0 2 2h6" fill="#D9A514"/><path d="M9 16h12M9 21h8" stroke="#1B1A17" stroke-width="2.4" stroke-linecap="round"/></svg>
            MemoMe
        </div>

        <h1>Mise à jour en cours</h1>
        <p>MemoMe revient dans quelques instants. Cette page se recharge toute seule.</p>

        <div class="etat" role="status">
            <span>Tes notes ne sont pas touchées</span>
            <span class="puce">Maintenance</span>
        </div>
    </main>
</body>
</html>
