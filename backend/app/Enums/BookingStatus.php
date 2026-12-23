<?php

namespace App\Enums;

enum BookingStatus: string
{
    case PendingPayment = 'pending_payment';
    case Paid = 'paid';
    case Confirmed = 'confirmed';
    case Cancelled = 'cancelled';
    case Completed = 'completed';
    case Refunded = 'refunded';
    /** Payée trop tard : la chambre a été reprise entre-temps, l'admin doit rembourser. */
    case ToRefund = 'to_refund';

    public function label(): string
    {
        return match ($this) {
            self::PendingPayment => 'En attente de paiement',
            self::Paid => 'Payée',
            self::Confirmed => 'Confirmée par l\'hôtel',
            self::Cancelled => 'Annulée',
            self::Completed => 'Séjour terminé',
            self::Refunded => 'Remboursée',
            self::ToRefund => 'À rembourser',
        };
    }

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
