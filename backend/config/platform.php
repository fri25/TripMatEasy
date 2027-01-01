<?php

/*
 * Règles métier de la plateforme Tripizi.
 * Le taux de commission courant est stocké dans la table settings (modifiable par
 * l'administrateur, CDC 4.4.3) ; la valeur ci-dessous sert de défaut.
 */
return [

    'name' => env('APP_NAME', 'Tripizi'),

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
        // Déclencheur du reversement pour les chambres (réglage admin payout_trigger) :
        // immediate | after_checkin | after_checkout. Les repas : à la livraison (sauf immediate).
        'trigger' => env('PAYOUT_TRIGGER', 'after_checkin'),
        // Arrivée confirmée automatiquement X heures après le début du jour d'arrivée (heure du
        // Bénin) sans litige ; même délai après le jour de départ pour after_checkout.
        // 36 h = le lendemain de l'arrivée à midi. Réglage admin payout_delay_hours.
        'delay_hours' => (int) env('PAYOUT_DELAY_HOURS', 36),
        'timezone' => 'Africa/Porto-Novo',
        // Nouvelle tentative automatique puis alerte admin (CDC 5)
        'max_attempts' => 5,
        'backoff_seconds' => [60, 300, 900, 3600],
    ],

    // Paiement en ligne (Mobile Money, carte). En production, fermé tant que l'admin ne l'ouvre pas dans
    // Paramètres : sans compte FedaPay validé, le client attendrait une demande qui n'arrive jamais.
    'online_payment' => env('ONLINE_PAYMENT', env('APP_ENV') !== 'production'),

    // Commandes de repas à emporter (réglages admin du même nom)
    'orders' => [
        'expiry_minutes' => (int) env('ORDER_EXPIRY_MINUTES', 10),
        'service_fee' => (int) env('ORDER_SERVICE_FEE', 150),
        'payout_after_ready_hours' => (int) env('ORDER_PAYOUT_AFTER_READY_HOURS', 2),
        'max_pay_on_site_orders' => (int) env('ORDER_MAX_PAY_ON_SITE', 2),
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

    // Alertes admin : WhatsApp (SMS en secours) et/ou e-mail. Les alertes fréquentes (paiements
    // échoués, agrégateur injoignable) sont regroupées : une au plus toutes les 10 minutes.
    'admin_alert_phone' => env('ADMIN_ALERT_PHONE'),
    'admin_alert_email' => env('ADMIN_ALERT_EMAIL'),

    // Compte administrateur créé par ProductionSeeder (connexion par code SMS)
    'admin' => [
        'phone' => env('ADMIN_PHONE'),
        // Seule adresse admise pour ce numéro quand les codes partent par e-mail
        'email' => env('ADMIN_EMAIL'),
        'name' => env('ADMIN_NAME', 'Administrateur'),
    ],
];
