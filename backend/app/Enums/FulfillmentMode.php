<?php

namespace App\Enums;

enum FulfillmentMode: string
{
    case Delivery = 'delivery';
    case Pickup = 'pickup';

    public function label(): string
    {
        return match ($this) {
            self::Delivery => 'Livré à l\'hôtel',
            self::Pickup => 'À emporter',
        };
    }

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
