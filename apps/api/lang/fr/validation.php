<?php

// Les messages de validation de l'API, en français. Seules les règles qu'elle emploie sont traduites.

return [
    'accepted' => 'Confirme :attribute.',
    'array' => ':attribute doit être une liste.',
    'email' => ':attribute doit être une adresse e-mail valable.',
    'in' => ':attribute n’est pas une valeur acceptée.',
    'integer' => ':attribute doit être un nombre entier.',
    'max' => [
        'string' => ':attribute ne doit pas dépasser :max caractères.',
        'numeric' => ':attribute ne doit pas dépasser :max.',
        'array' => ':attribute ne doit pas avoir plus de :max éléments.',
    ],
    'min' => [
        'numeric' => ':attribute doit valoir au moins :min.',
        'string' => ':attribute doit avoir au moins :min caractères.',
    ],
    'regex' => ':attribute n’a pas le bon format.',
    'required' => ':attribute est obligatoire.',
    'required_with' => ':attribute est obligatoire avec :values.',
    'required_without' => ':attribute est obligatoire sans :values.',
    'string' => ':attribute doit être un texte.',

    'attributes' => [
        'email' => 'L’adresse e-mail',
        'code' => 'Le code',
        'lien' => 'Le lien',
        'appareil' => 'Le nom de l’appareil',
        'depuis' => 'La révision',
        'generation' => 'La génération',
        'format' => 'Le format',
        'version' => 'La version',
        'confirmer' => 'l’effacement',
    ],
];
