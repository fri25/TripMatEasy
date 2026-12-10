<?php

namespace App\Enums;

enum PaymentMethod: string
{
    case MtnMomo = 'mtn_momo';
    case MoovMoney = 'moov_money';
    case BankTransfer = 'bank_transfer';

    public function label(): string
    {
        return match ($this) {
            self::MtnMomo => 'MTN Mobile Money',
            self::MoovMoney => 'Moov Money',
            self::BankTransfer => 'Virement bancaire',
        };
    }

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
