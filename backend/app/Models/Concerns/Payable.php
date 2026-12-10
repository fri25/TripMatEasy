<?php

namespace App\Models\Concerns;

use App\Models\Payment;
use Illuminate\Database\Eloquent\Relations\MorphMany;

/**
 * Objet qui peut être payé : réservation, commande ou mission de groupe.
 */
trait Payable
{
    public function payments(): MorphMany
    {
        return $this->morphMany(Payment::class, 'payable');
    }

    /** Montant à encaisser, en FCFA. */
    public function amountDue(): int
    {
        return (int) $this->total_amount;
    }

    /** Appelé une fois le paiement confirmé par webhook. */
    abstract public function markAsPaid(): void;

    /**
     * Parts à reverser : une entrée par partenaire concerné.
     *
     * @return list<array{partner: \App\Models\Partner, amount: int, source: \Illuminate\Database\Eloquent\Model}>
     */
    abstract public function payoutShares(): array;
}
