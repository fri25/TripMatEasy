<?php

namespace App\Services\Payments;

use App\Enums\PaymentStatus;

/**
 * État d'une transaction relu directement auprès de l'agrégateur (et non d'après le webhook).
 * C'est la seule source qui fait foi pour confirmer un paiement.
 */
final readonly class TransactionState
{
    public function __construct(
        /** null = encore en attente chez l'agrégateur */
        public ?PaymentStatus $status,
        public int $amount,
        public int $fee = 0,
        public ?string $merchantReference = null,
        public array $raw = [],
    ) {}
}
