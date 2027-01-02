@extends('mail.cadre')

@section('titre', $titre)

@section('contenu')
    <p style="margin:0 0 14px;font-size:20px;line-height:1.3;font-weight:700;">{{ $titre }}</p>
    <p style="margin:0 0 20px;font-size:16px;line-height:1.5;">{{ $raison }}</p>
    @if ($surLeServeur)
        <p style="margin:0 0 20px;font-size:16px;line-height:1.5;color:#6B675F;">La copie sur ton serveur est faite : tes données sont sauvegardées. Il manque seulement celle de Google Drive.</p>
    @else
        <p style="margin:0 0 20px;font-size:16px;line-height:1.5;color:#6B675F;">Tes notes restent sur tes appareils et sur le serveur ; seule la sauvegarde de cette nuit manque. Tu peux en relancer une depuis l'appli.</p>
    @endif
    <table role="presentation" cellpadding="0" cellspacing="0">
        <tr>
            <td style="background:#F2C230;border-radius:12px;">
                <a href="{{ $lien }}" style="display:inline-block;padding:14px 22px;font-size:16px;font-weight:600;color:#1B1A17;text-decoration:none;">Voir les sauvegardes</a>
            </td>
        </tr>
    </table>
@endsection
