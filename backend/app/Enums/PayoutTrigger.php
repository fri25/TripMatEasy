<?php

namespace App\Enums;

/** Moment où la part du partenaire lui est reversée, pour les chambres (réglage admin payout_trigger). */
enum PayoutTrigger: string
{
    case Immediate = 'immediate';
    case AfterCheckin = 'after_checkin';
    case AfterCheckout = 'after_checkout';

    public function label(): string
    {
        return match ($this) {
            self::Immediate => 'Dès le paiement',
            self::AfterCheckin => 'Après l\'arrivée du client',
            self::AfterCheckout => 'Après le départ du client',
        };
    }

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
