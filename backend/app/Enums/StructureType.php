<?php

namespace App\Enums;

enum StructureType: string
{
    case Ministere = 'ministere';
    case Direction = 'direction';
    case Projet = 'projet';
    case Autre = 'autre';

    public function label(): string
    {
        return match ($this) {
            self::Ministere => 'Ministère',
            self::Direction => 'Direction',
            self::Projet => 'Projet',
            self::Autre => 'Autre structure publique',
        };
    }

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
