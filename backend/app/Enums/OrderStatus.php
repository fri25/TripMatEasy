<?php

namespace App\Enums;

/**
 * Codes en base inchangés ; libellés du parcours à emporter :
 * en attente de paiement → payée (ou à payer sur place) → en préparation → prête → récupérée.
 */
enum OrderStatus: string
{
    case PendingPayment = 'pending_payment';
    // Payée en ligne
    case Received = 'received';
    // Commande « payer sur place » transmise au vendeur
    case PayOnSite = 'pay_on_site';
    case Preparing = 'preparing';
    case Ready = 'ready';
    case Delivered = 'delivered';
    case Cancelled = 'cancelled';
    case Refunded = 'refunded';

    public function label(): string
    {
        return match ($this) {
            self::PendingPayment => 'En attente de paiement',
            self::Received => 'Payée',
            self::PayOnSite => 'À payer sur place',
            self::Preparing => 'En préparation',
            self::Ready => 'Prête',
            self::Delivered => 'Récupérée',
            self::Cancelled => 'Annulée',
            self::Refunded => 'Remboursée',
        };
    }

    /** Statuts où le vendeur a la commande (annulable par le client tant qu'elle n'est pas en préparation). */
    public function isCancellableByCustomer(): bool
    {
        return in_array($this, [self::PendingPayment, self::Received, self::PayOnSite], true);
    }

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
