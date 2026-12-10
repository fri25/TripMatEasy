<?php

namespace App\Enums;

enum UserRole: string
{
    case Agent = 'agent';
    case Partner = 'partner';
    case StructureManager = 'structure_manager';
    case Admin = 'admin';

    public function label(): string
    {
        return match ($this) {
            self::Agent => 'Agent',
            self::Partner => 'Partenaire',
            self::StructureManager => 'Gestionnaire de structure',
            self::Admin => 'Administrateur',
        };
    }

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
