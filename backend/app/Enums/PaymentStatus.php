<?php

namespace App\Enums;

enum PaymentStatus: string
{
    case Pending = 'pending';
    case Approved = 'approved';
    case Declined = 'declined';
    case Cancelled = 'cancelled';
    case Refunded = 'refunded';
    /** Échec technique : l'agrégateur n'a pas pu créer la transaction (rien n'a été débité). */
    case Failed = 'failed';

    public function label(): string
    {
        return match ($this) {
            self::Pending => 'En attente',
            self::Approved => 'Approuvé',
            self::Declined => 'Refusé',
            self::Cancelled => 'Annulé',
            self::Refunded => 'Remboursé',
            self::Failed => 'Échec technique',
        };
    }

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
