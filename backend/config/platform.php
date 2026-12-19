<?php

/*
 * Règles métier de la plateforme Mission&Séjour.
 * Le taux de commission courant est stocké dans la table settings (modifiable par
 * l'administrateur, CDC 4.4.3) ; la valeur ci-dessous sert de défaut.
 */
return [

    'name' => env('APP_NAME', 'Mission&Séjour'),

    'frontend_url' => env('FRONTEND_URL', 'http://localhost:3000'),

    'currency' => 'XOF',

    'commission' => [
        'default_rate' => (float) env('PLATFORM_COMMISSION_RATE', 10),
    ],

    'otp' => [
        'length' => 6,
        'ttl_minutes' => 10,
        'max_attempts' => 5,
    ],

    'payouts' => [
        // Nouvelle tentative automatique puis alerte admin (CDC 5)
        'max_attempts' => 5,
        'backoff_seconds' => [60, 300, 900, 3600],
    ],

    'bookings' => [
        // Chambre bloquée pendant le paiement (minutes). Modifiable par l'admin (réglage
        // booking_hold_minutes) ; au-delà, la réservation expire et la chambre est libérée.
        'payment_hold_minutes' => (int) env('BOOKING_PAYMENT_HOLD_MINUTES', 10),
        // Essais de paiement par réservation (chaque essai prolonge le blocage)
        'max_payment_attempts' => 3,
        // Délai laissé au partenaire pour confirmer avant relance puis annulation (CDC 10)
        'partner_confirmation_minutes' => 60,
        'partner_reminder_minutes' => 20,
    ],

    'admin_alert_phone' => env('ADMIN_ALERT_PHONE'),

    // Compte administrateur créé par ProductionSeeder (connexion par code SMS)
    'admin' => [
        'phone' => env('ADMIN_PHONE'),
        'name' => env('ADMIN_NAME', 'Administrateur'),
    ],
];
