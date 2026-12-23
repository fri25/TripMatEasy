<?php

namespace App\Enums;

enum PayoutStatus: string
{
    /** Programmé : attend l'arrivée du client, son départ ou la livraison du repas. */
    case OnHold = 'on_hold';
    case Pending = 'pending';
    case Processing = 'processing';
    case Sent = 'sent';
    case Failed = 'failed';
    /** Annulé avant le déclenchement (réservation annulée ou remboursée) : rien n'est versé. */
    case Cancelled = 'cancelled';

    public function label(): string
    {
        return match ($this) {
            self::OnHold => 'Programmé',
            self::Pending => 'En attente',
            self::Processing => 'En cours',
            self::Sent => 'Versé',
            self::Failed => 'Échec',
            self::Cancelled => 'Annulé',
        };
    }

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
