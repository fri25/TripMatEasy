<?php

namespace App\Jobs;

use App\Models\WebhookEvent;
use App\Services\Notifications\NotificationService;
use App\Services\Payments\PaymentService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * Traitement d'un webhook de paiement déjà authentifié (signature vérifiée à la réception).
 * Relit la transaction chez l'agrégateur puis confirme le paiement (PaymentService).
 *
 * Idempotent : l'évènement est verrouillé et marqué traité ; le paiement est lui-même
 * verrouillé et un paiement déjà confirmé n'est jamais retraité ni reversé deux fois.
 */
class ProcessPaymentWebhook implements ShouldQueue
{
    use Queueable;

    public int $tries = 8;

    public function __construct(public int $webhookEventId)
    {
        $this->onQueue('webhooks');
    }

    /** Agrégateur injoignable : nouvel essai après 10 s, 30 s, 1 min, 2 min, 5 min, 10 min, 30 min. */
    public function backoff(): array
    {
        return [10, 30, 60, 120, 300, 600, 1800];
    }

    public function handle(PaymentService $payments): void
    {
        $event = DB::transaction(function () {
            $event = WebhookEvent::lockForUpdate()->find($this->webhookEventId);

            return $event && ! $event->processed_at && $event->signature_valid ? $event : null;
        });
        if (! $event) {
            return; // déjà traité, ou jamais authentifié
        }

        if ($event->transaction_id) {
            $payments->syncWithGateway($event->transaction_id, $event->payload);
        }

        $event->update(['processed_at' => now(), 'error' => null]);
    }

    public function failed(?Throwable $e): void
    {
        $event = WebhookEvent::find($this->webhookEventId);
        $event?->update(['error' => $e?->getMessage()]);

        app(NotificationService::class)->alertAdmin(
            "Webhook de paiement {$event?->event_id} non traité après {$this->tries} essais : {$e?->getMessage()}. "
            .'Le paiement sera revérifié par la réconciliation automatique ; sinon le traiter à la main.'
        );
    }
}
