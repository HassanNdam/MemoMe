@extends('mail.cadre')

@section('titre', $titre)

@section('contenu')
    <p style="margin:0 0 20px;font-size:20px;line-height:1.3;font-weight:700;">{{ $titre }}</p>
    @if (count($aujourdhui))
        <p style="margin:0 0 8px;font-size:14px;font-weight:600;color:#6B675F;text-transform:uppercase;letter-spacing:.04em;">Aujourd’hui</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;">
            @foreach ($aujourdhui as $note)
                <tr>
                    <td style="padding:10px 0;border-top:1px solid #ECEAE4;">
                        <a href="{{ $note['lien'] }}" style="font-size:16px;font-weight:600;color:#1B1A17;text-decoration:none;">{{ $note['titre'] }}</a>
                        @if ($note['categorie'] !== '')
                            <div style="font-size:14px;color:#6B675F;">{{ $note['categorie'] }}</div>
                        @endif
                    </td>
                </tr>
            @endforeach
        </table>
    @endif
    @if (count($enRetard))
        <p style="margin:0 0 8px;font-size:14px;font-weight:600;color:#B3261E;text-transform:uppercase;letter-spacing:.04em;">En retard</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;">
            @foreach ($enRetard as $note)
                <tr>
                    <td style="padding:10px 0;border-top:1px solid #ECEAE4;">
                        <a href="{{ $note['lien'] }}" style="font-size:16px;font-weight:600;color:#1B1A17;text-decoration:none;">{{ $note['titre'] }}</a>
                        <div style="font-size:14px;color:#6B675F;">{{ $note['retard'] }}@if ($note['categorie'] !== '') · {{ $note['categorie'] }}@endif</div>
                    </td>
                </tr>
            @endforeach
        </table>
    @endif
    <table role="presentation" cellpadding="0" cellspacing="0">
        <tr>
            <td style="background:#F2C230;border-radius:12px;">
                <a href="{{ $toutes }}" style="display:inline-block;padding:14px 22px;font-size:16px;font-weight:600;color:#1B1A17;text-decoration:none;">Voir les échéances</a>
            </td>
        </tr>
    </table>
    <p style="margin:24px 0 0;font-size:14px;line-height:1.5;color:#6B675F;">Tu reçois cet e-mail parce que le rappel du matin est activé. <a href="{{ $reglages }}" style="color:#6B675F;">Changer l’heure ou l’arrêter</a>.</p>
@endsection
