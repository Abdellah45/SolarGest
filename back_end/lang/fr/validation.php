<?php

return [
    'required' => 'Ce champ est obligatoire.',
    'string' => 'Ce champ doit être un texte.',
    'email' => 'Ce champ doit être une adresse e-mail valide.',
    'numeric' => 'Ce champ doit être un nombre.',
    'integer' => 'Ce champ doit être un entier.',
    'array' => 'Ce champ doit être une liste.',
    'date_format' => 'Ce champ doit respecter le format :format.',
    'after_or_equal' => 'Cette date ne peut pas être antérieure à :date.',
    'in' => 'La valeur choisie est invalide.',
    'exists' => 'La valeur choisie est introuvable.',
    'unique' => 'Cette valeur est déjà utilisée.',
    'same' => 'Ce champ doit être identique à :other.',
    'different' => 'Ce champ doit être différent de :other.',
    'regex' => 'Le format de ce champ est invalide.',
    'min' => [
        'numeric' => 'La valeur doit être au moins :min.',
        'string' => 'Ce champ doit contenir au moins :min caractères.',
        'array' => 'Cette liste doit contenir au moins :min éléments.',
        'file' => 'Le fichier doit faire au moins :min ko.',
    ],
    'max' => [
        'numeric' => 'La valeur ne peut pas dépasser :max.',
        'string' => 'Ce champ ne peut pas dépasser :max caractères.',
        'array' => 'Cette liste ne peut pas dépasser :max éléments.',
        'file' => 'Le fichier ne peut pas dépasser :max ko.',
    ],
    'gt' => [
        'numeric' => 'La valeur doit être supérieure à :value.',
        'string' => 'Ce champ doit être plus long que :value caractères.',
        'array' => 'Cette liste doit contenir plus de :value éléments.',
        'file' => 'Le fichier doit être supérieur à :value ko.',
    ],
    'attributes' => [],
    'custom' => [],
];
