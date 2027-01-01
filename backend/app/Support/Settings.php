<?php

namespace App\Support;

use App\Models\Setting;

/**
 * Réglages admin du mode festival (table settings), avec leurs valeurs par défaut
 * dans config/platform.php. Un seul endroit pour les lire, typés.
 */
final class Settings
{
    /** Paiement en ligne ouvert. Sinon : commandes à emporter payées au vendeur, hôtels contactés directement. */
    public static function onlinePayment(): bool
    {
        return (bool) Setting::get('online_payment', config('platform.online_payment'));
    }

    /** Délai pour payer en ligne une commande, après quoi elle expire (minutes). */
    public static function orderExpiryMinutes(): int
    {
        return (int) Setting::get('order_expiry_minutes', config('platform.orders.expiry_minutes'));
    }

    /** Frais de service ajoutés aux commandes payées en ligne (FCFA). */
    public static function serviceFee(): int
    {
        return (int) Setting::get('service_fee', config('platform.orders.service_fee'));
    }

    /** Reversement automatique X heures après « Prête », si la commande n'est pas marquée récupérée. */
    public static function payoutAfterReadyHours(): int
    {
        return (int) Setting::get('payout_after_ready_hours', config('platform.orders.payout_after_ready_hours'));
    }

    /** Commandes « payer sur place » en cours au maximum par numéro de téléphone (anti-abus). */
    public static function maxPayOnSiteOrders(): int
    {
        return (int) Setting::get('max_pay_on_site_orders', config('platform.orders.max_pay_on_site_orders'));
    }
}
