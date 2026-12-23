<?php

namespace App\Services\Payments;

use App\Jobs\ProcessPaymentWebhook;
use App\Models\WebhookEvent;
use App\Services\Payments\Contracts\PaymentGateway;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * Réception d'un webhook de paiement : rapide, sans appel à l'agrégateur.
 *
 * 1. Signature invalide → rejet + log. Rien n'est enregistré sous l'identifiant de
 *    l'évènement : un faux webhook ne peut donc pas « bloquer » le vrai, qui porte le même.
 * 2. Évènement enregistré une seule fois (unique provider + event_id).
 * 3. Traitement en file (ProcessPaymentWebhook) : relecture chez l'agrégateur, confirmation.
 *    Un doublon d'un évènement pas encore traité relance le traitement (idempotent).
 */
class WebhookProcessor
{
    public function __construct(private readonly PaymentGateway $gateway) {}

    /**
     * @return bool false si la signature est invalide
     */
    public function handle(Request $request): bool
    {
        if (! $this->gateway->verifyWebhookSignature($request)) {
            Log::warning('Webhook de paiement rejeté : signature invalide', [
                'provider' => $this->gateway->name(),
                'ip' => $request->ip(),
                'event_id' => $request->json('id'),
                'signature_header' => $request->header('X-FEDAPAY-SIGNATURE') ?? $request->header('X-Fake-Signature'),
                'secret_configured' => filled(config('services.fedapay.webhook_secret')),
            ]);

            return false;
        }

        $payload = $this->gateway->parseWebhook($request);

        try {
            // Transaction (point de sauvegarde si imbriquée) : sur PostgreSQL, un doublon
            // n'interrompt ainsi pas une éventuelle transaction englobante.
            $event = DB::transaction(fn () => WebhookEvent::create([
                'provider' => $this->gateway->name(),
                'event_id' => $payload->eventId,
                'transaction_id' => $payload->transactionId,
                'type' => $payload->type,
                'payload' => $payload->raw,
                'signature_valid' => true,
            ]));
        } catch (UniqueConstraintViolationException) {
            $event = WebhookEvent::where('provider', $this->gateway->name())->where('event_id', $payload->eventId)->first();
            if ($event && ! $event->processed_at) {
                ProcessPaymentWebhook::dispatch($event->id); // le premier essai a pu échouer
            }

            return true; // déjà reçu : on acquitte
        }

        ProcessPaymentWebhook::dispatch($event->id);

        return true;
    }
}
