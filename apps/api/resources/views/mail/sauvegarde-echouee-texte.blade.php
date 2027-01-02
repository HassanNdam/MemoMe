{{ $titre }}

{{ $raison }}

@if ($surLeServeur)
La copie sur ton serveur est faite : tes données sont sauvegardées. Il manque seulement celle de Google Drive.
@else
Tes notes restent sur tes appareils et sur le serveur ; seule la sauvegarde de cette nuit manque. Tu peux en relancer une depuis l'appli.
@endif

Voir les sauvegardes : {{ $lien }}
