<?php

return [
    // Business timezone (RG7 and date filters). Database stays in UTC.
    'timezone' => 'Africa/Casablanca',

    // API key expected in the X-API-Key header by POST /simulateur/releves
    'simulateur_api_key' => env('SIMULATEUR_API_KEY'),

    // First administrator created by the seeder (RG10)
    'admin' => [
        'nom' => env('ADMIN_NOM', 'Administrateur'),
        'email' => env('ADMIN_EMAIL'),
        'password' => env('ADMIN_PASSWORD'),
    ],

    // Login lockout: 5 failures per e-mail -> blocked 15 minutes
    'login' => [
        'max_attempts' => 5,
        'lockout_seconds' => 900,
    ],

    // RG7: alert window on the LOCAL hour of the reading: start <= hour < end
    'alertes' => [
        'heure_debut' => 10,
        'heure_fin' => 16,
    ],

    // Maximum range of GET /centrales/{id}/releves
    'releves_max_jours' => 31,

    // Maximum range of GET /rapports/production.pdf
    'rapport_max_jours' => 366,
];
