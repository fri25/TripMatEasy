<?php

namespace App\Enums;

use App\Support\Settings;

enum PaymentMethod: string
{
    case MtnMomo = 'mtn_momo';
    case MoovMoney = 'moov_money';
    case BankTransfer = 'bank_transfer';
    /** Visa / Mastercard via la page de paiement de l'agrégateur (FEDAPAY_CARD_ENABLED). */
    case Card = 'card';

    public function label(): string
    {
        return match ($this) {
            self::MtnMomo => 'MTN Mobile Money',
            self::MoovMoney => 'Moov Money',
            self::BankTransfer => 'Virement bancaire',
            self::Card => 'Carte bancaire',
        };
    }

    /**
     * Moyens proposés au client pour payer. La carte n'apparaît que si elle est activée sur le
     * compte de l'agrégateur et dans la configuration (services.fedapay.card_enabled).
     *
     * @return list<self>
     */
    public static function forCustomers(): array
    {
        if (! Settings::onlinePayment()) {
            return [];
        }

        return array_values(array_filter([
            self::MtnMomo,
            self::MoovMoney,
            config('services.fedapay.card_enabled') ? self::Card : null,
        ]));
    }

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
