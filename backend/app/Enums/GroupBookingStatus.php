<?php

namespace App\Enums;

enum GroupBookingStatus: string
{
    case Draft = 'draft';
    case Quoted = 'quoted';
    case Allocated = 'allocated';
    case Paid = 'paid';
    case InProgress = 'in_progress';
    case Completed = 'completed';
    case Cancelled = 'cancelled';

    public function label(): string
    {
        return match ($this) {
            self::Draft => 'Brouillon',
            self::Quoted => 'Devis émis',
            self::Allocated => 'Répartition validée',
            self::Paid => 'Payée',
            self::InProgress => 'Mission en cours',
            self::Completed => 'Mission terminée',
            self::Cancelled => 'Annulée',
        };
    }

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
