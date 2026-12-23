<?php

namespace App\Models\Concerns;

use App\Models\Partner;
use App\Models\Payment;
use Illuminate\Database\Eloquent\Model;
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

    /**
     * Appelé une fois le paiement confirmé par l'agrégateur, dans une transaction, paiement
     * verrouillé. Renvoie null si le paiement est accepté ; sinon le motif pour lequel il
     * doit être remboursé (paiement tardif impossible à honorer, double paiement…) :
     * aucun reversement n'est alors créé.
     */
    abstract public function markAsPaid(Payment $payment): ?string;

    /**
     * Parts à reverser : une entrée par partenaire concerné.
     *
     * @return list<array{partner: Partner, amount: int, source: Model}>
     */
    abstract public function payoutShares(): array;
}
