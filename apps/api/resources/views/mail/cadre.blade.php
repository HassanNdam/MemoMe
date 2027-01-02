<!DOCTYPE html>
{{-- Le cadre des e-mails de MemoMe, comme celui du code de connexion : styles en ligne et tableaux,
     ce que les logiciels de messagerie lisent le mieux. --}}
<html lang="fr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light only">
    <title>@yield('titre')</title>
</head>
<body style="margin:0;padding:0;background:#F4F3EF;color:#1B1A17;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F3EF;">
    <tr>
        <td align="center" style="padding:32px 16px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
                <tr>
                    <td style="padding:0 4px 24px;font-size:17px;font-weight:600;">
                        <span style="display:inline-block;width:14px;height:18px;background:#F2C230;border-radius:2px;vertical-align:-3px;margin-right:8px;"></span>MemoMe
                    </td>
                </tr>
                <tr>
                    <td style="background:#FFFFFF;border-radius:16px;padding:28px 24px;">
                        @yield('contenu')
                    </td>
                </tr>
            </table>
        </td>
    </tr>
</table>
</body>
</html>
