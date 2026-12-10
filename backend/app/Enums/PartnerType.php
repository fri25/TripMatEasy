<?php

namespace App\Enums;

enum PartnerType: string
{
    case Hotel = 'hotel';
    case Restaurant = 'restaurant';
    case Maquis = 'maquis';

    public function label(): string
    {
        return match ($this) {
            self::Hotel => 'Hôtel',
            self::Restaurant => 'Restaurant',
            self::Maquis => 'Maquis',
        };
    }

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
