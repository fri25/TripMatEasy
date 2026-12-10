<?php

namespace App\Services\Payments;

use App\Enums\PaymentStatus;

/**
 * Évènement de paiement normalisé, indépendant de l'agrégateur.
 */
final readonly class WebhookPayload
{
    public function __construct(
        public string $eventId,
        public string $type,
        public ?string $transactionId,
        public ?PaymentStatus $status,
        public int $fee = 0,
        public array $raw = [],
    ) {}
}
