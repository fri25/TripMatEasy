<?php

namespace App\Enums;

enum PartnerStatus: string
{
    // Repéré à l'avance (import CSV), pas encore d'accord : jamais visible des clients
    case Prospect = 'prospect';
    case Pending = 'pending';
    case Active = 'active';
    case Suspended = 'suspended';

    public function label(): string
    {
        return match ($this) {
            self::Prospect => 'Prospect (pas encore accepté)',
            self::Pending => 'En attente de vérification',
            self::Active => 'Actif',
            self::Suspended => 'Suspendu',
        };
    }

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
