<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    // Agrégateur Mobile Money (CDC 5) : MTN MoMo et Moov Money. fake = simulation locale
    'payment_gateway' => env('PAYMENT_GATEWAY', 'fake'),

    'fedapay' => [
        'environment' => env('FEDAPAY_ENV', 'sandbox'), // sandbox | live
        'secret_key' => env('FEDAPAY_SECRET_KEY'),
        'webhook_secret' => env('FEDAPAY_WEBHOOK_SECRET'),
        'base_url' => env('FEDAPAY_ENV', 'sandbox') === 'live'
            ? 'https://api.fedapay.com/v1'
            : 'https://sandbox-api.fedapay.com/v1',
        'callback_url' => env('FEDAPAY_CALLBACK_URL', env('FRONTEND_URL').'/paiement/retour'),
        // Carte bancaire (Visa, Mastercard) : à activer seulement après l'avoir activée sur le
        // compte FedaPay et testée en sandbox (voir docs/paiement-carte.md).
        'card_enabled' => (bool) env('FEDAPAY_CARD_ENABLED', false),
    ],

    // Notifications (CDC 4 et 7) : WhatsApp en priorité, SMS en secours
    'whatsapp' => [
        'driver' => env('WHATSAPP_DRIVER', 'log'), // log | meta
        'api_version' => env('WHATSAPP_API_VERSION', 'v21.0'),
        'phone_number_id' => env('WHATSAPP_PHONE_NUMBER_ID'),
        'token' => env('WHATSAPP_TOKEN'),
        'app_secret' => env('WHATSAPP_APP_SECRET'),        // signature des webhooks (X-Hub-Signature-256)
        'verify_token' => env('WHATSAPP_VERIFY_TOKEN'),    // vérification de l'URL du webhook
        // Gabarit interne => nom du modèle approuvé chez Meta (langue fr). Sans modèle,
        // le message part en texte libre, accepté seulement dans les 24 h d'une réponse.
        'templates' => [
            'partner_new_booking' => env('WA_TPL_PARTNER_NEW_BOOKING', 'nouvelle_reservation'),
            'partner_new_group' => env('WA_TPL_PARTNER_NEW_GROUP', 'nouvelle_mission_groupe'),
            'partner_new_order' => env('WA_TPL_PARTNER_NEW_ORDER', 'nouvelle_commande'),
            'partner_reminder' => env('WA_TPL_PARTNER_REMINDER', 'rappel_confirmation'),
            'booking_paid' => env('WA_TPL_BOOKING_PAID', 'reservation_payee'),
            'booking_confirmed' => env('WA_TPL_BOOKING_CONFIRMED', 'reservation_confirmee'),
            'order_status' => env('WA_TPL_ORDER_STATUS', 'suivi_commande'),
            'group_member_allocated' => env('WA_TPL_GROUP_MEMBER', 'affectation_mission'),
            'payment_receipt' => env('WA_TPL_PAYMENT_RECEIPT', 'recu_paiement'),
            'payout_sent' => env('WA_TPL_PAYOUT_SENT', 'versement_partenaire'),
            'admin_alert' => env('WA_TPL_ADMIN_ALERT', 'alerte_admin'),
            // Vodun Days : commandes à emporter. Chaque modèle a un bouton « lien » dont l'URL
            // est https://<domaine>/{{1}} : la fin du lien (chemin signé) est envoyée en paramètre.
            'vendor_new_order' => env('WA_TPL_VENDOR_NEW_ORDER', 'vendeur_nouvelle_commande'),
            'vendor_welcome' => env('WA_TPL_VENDOR_WELCOME', 'vendeur_bienvenue'),
            'order_ready' => env('WA_TPL_ORDER_READY', 'commande_prete'),
            'partner_order_cancelled' => env('WA_TPL_ORDER_CANCELLED', 'commande_annulee'),
        ],
        // Modèles validés AVEC un bouton lien (les anciens modèles n'en ont pas : Meta refuserait)
        'templates_with_link' => ['vendor_new_order', 'vendor_welcome', 'order_ready'],
        'support_number' => env('WHATSAPP_SUPPORT_NUMBER'),
    ],

    'sms' => [
        'driver' => env('SMS_DRIVER', 'log'), // log | mail (réglages MAIL_*) | brevo | http
        'endpoint' => env('SMS_ENDPOINT'), // brevo : laisser vide (adresse par défaut de l'API)
        'api_key' => env('SMS_API_KEY'),
        'sender' => env('SMS_SENDER', 'Tripizi'),
    ],

];
