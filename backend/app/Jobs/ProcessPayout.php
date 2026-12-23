<?php

namespace App\Jobs;

use App\Enums\PayoutStatus;
use App\Models\Payout;
use App\Services\Notifications\NotificationService;
use App\Services\Payments\Contracts\PaymentGateway;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * Reversement de la part partenaire (90 %) sur son Mobile Money.
 * Nouvelles tentatives automatiques, puis alerte à l'administrateur (CDC 5).
 */
class ProcessPayout implements ShouldQueue
{
    use Queueable;

    public function __construct(public int $payoutId)
    {
        $this->onQueue('payouts');
    }

    public function tries(): int
    {
        return config('platform.payouts.max_attempts');
    }

    public function backoff(): array
    {
        return config('platform.payouts.backoff_seconds');
    }

    public function handle(PaymentGateway $gateway, NotificationService $notifications): void
    {
        $payout = DB::transaction(function () {
            $payout = Payout::lockForUpdate()->find($this->payoutId);
            // Seul un reversement « en attente » part : déjà versé, en cours, encore programmé
            // (arrivée du client non confirmée) ou annulé → rien à faire (idempotence).
            if ($payout?->status !== PayoutStatus::Pending) {
                return null;
            }
            $payout->update(['status' => PayoutStatus::Processing, 'attempts' => $payout->attempts + 1]);

            return $payout;
        });

        if (! $payout) {
            return;
        }

        try {
            $providerId = $gateway->sendPayout($payout);
        } catch (Throwable $e) {
            $payout->update(['status' => PayoutStatus::Pending, 'last_error' => $e->getMessage()]);
            throw $e; // la file réessaie selon backoff()
        }

        $payout->update(['status' => PayoutStatus::Sent, 'provider_payout_id' => $providerId, 'sent_at' => now(), 'last_error' => null]);
        $notifications->payoutSent($payout);
    }

    public function failed(?Throwable $e): void
    {
        $payout = Payout::find($this->payoutId);
        $payout?->update(['status' => PayoutStatus::Failed, 'last_error' => $e?->getMessage()]);

        if ($payout) {
            app(NotificationService::class)->alertAdmin("Échec du reversement {$payout->idempotency_key} ({$payout->net_amount} FCFA) : {$e?->getMessage()}");
        }
    }
}
