<?php

namespace App\Enums;

enum DocumentType: string
{
    case Receipt = 'receipt';
    case Quote = 'quote';
    case Invoice = 'invoice';

    public function label(): string
    {
        return match ($this) {
            self::Receipt => 'Reçu',
            self::Quote => 'Devis',
            self::Invoice => 'Facture',
        };
    }

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
