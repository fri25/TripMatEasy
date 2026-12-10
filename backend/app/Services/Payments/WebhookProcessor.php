<?php

namespace App\Services\Payments;

use App\Models\WebhookEvent;
use App\Services\Payments\Contracts\PaymentGateway;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;

class WebhookProcessor
{
    public function __construct(
        private readonly PaymentGateway $gateway,
        private readonly PaymentService $payments,
    ) {}

    /**
     * @return bool false si la signature est invalide
     */
    public function handle(Request $request): bool
    {
        $valid = $this->gateway->verifyWebhookSignature($request);
        $payload = $this->gateway->parseWebhook($request);

        try {
            $event = WebhookEvent::create([
                'provider' => $this->gateway->name(),
                'event_id' => $payload->eventId,
                'type' => $payload->type,
                'payload' => $payload->raw,
                'signature_valid' => $valid,
            ]);
        } catch (UniqueConstraintViolationException) {
            return true; // évènement déjà reçu : on acquitte sans retraiter
        }

        if (! $valid) {
            $event->update(['error' => 'Signature invalide']);

            return false;
        }

        if ($payload->transactionId && $payload->status) {
            $this->payments->handleStatus($payload->transactionId, $payload->status, $payload->fee, $payload->raw);
        }

        $event->update(['processed_at' => now()]);

        return true;
    }
}
