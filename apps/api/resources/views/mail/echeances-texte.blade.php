{{ $titre }}

@if (count($aujourdhui))
AUJOURD’HUI
@foreach ($aujourdhui as $note)
- {{ $note['titre'] }}@if ($note['categorie'] !== '') ({{ $note['categorie'] }})@endif

  {{ $note['lien'] }}
@endforeach

@endif
@if (count($enRetard))
EN RETARD
@foreach ($enRetard as $note)
- {{ $note['titre'] }}, {{ $note['retard'] }}@if ($note['categorie'] !== '') ({{ $note['categorie'] }})@endif

  {{ $note['lien'] }}
@endforeach

@endif
Voir les échéances : {{ $toutes }}

Changer l’heure ou arrêter ce rappel : {{ $reglages }}
