<!DOCTYPE html>
{{-- L'e-mail de connexion, aux couleurs de MemoMe. Styles en ligne et tableaux : c'est ce que les
     logiciels de messagerie lisent le mieux. --}}
<html lang="fr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light only">
    <title>Ton code MemoMe</title>
</head>
<body style="margin:0;padding:0;background:#F4F3EF;color:#1B1A17;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F3EF;">
    <tr>
        <td align="center" style="padding:32px 16px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;">
                <tr>
                    <td style="padding:0 4px 24px;font-size:17px;font-weight:600;">
                        <span style="display:inline-block;width:14px;height:18px;background:#F2C230;border-radius:2px;vertical-align:-3px;margin-right:8px;"></span>MemoMe
                    </td>
                </tr>
                <tr>
                    <td style="background:#FFFFFF;border-radius:16px;padding:28px 24px;">
                        <p style="margin:0 0 6px;font-size:16px;color:#6B675F;">Ton code de connexion</p>
                        <p style="margin:0 0 20px;font-size:40px;line-height:1.1;font-weight:700;letter-spacing:6px;font-variant-numeric:tabular-nums;">{{ $code }}</p>
                        <p style="margin:0 0 20px;font-size:16px;line-height:1.5;">Tape-le dans MemoMe. Sur l'appareil à connecter, tu peux aussi toucher ce bouton :</p>
                        <table role="presentation" cellpadding="0" cellspacing="0">
                            <tr>
                                <td style="background:#F2C230;border-radius:12px;">
                                    <a href="{{ $lien }}" style="display:inline-block;padding:14px 22px;font-size:16px;font-weight:600;color:#1B1A17;text-decoration:none;">Ouvrir MemoMe</a>
                                </td>
                            </tr>
                        </table>
                        <p style="margin:24px 0 0;font-size:14px;line-height:1.5;color:#6B675F;">Valable {{ $minutes }} minutes. Si tu n'as rien demandé, ignore ce message : personne ne peut se connecter sans ce code.</p>
                    </td>
                </tr>
            </table>
        </td>
    </tr>
</table>
</body>
</html>
