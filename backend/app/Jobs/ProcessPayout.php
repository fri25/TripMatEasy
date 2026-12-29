<?php

namespace App\Jobs;

use App\Enums\PayoutStatus;
use App\Exceptions\PaymentGatewayException;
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
 *
 * Jamais deux versements : le transfert est créé (sans effet), son identifiant enregistré, puis
 * seulement démarré. Chaque nouvel essai reprend CE transfert et relit d'abord son état.
 */
class ProcessPayout implements ShouldQueue
{
    use Queueable;

    /** Secondes accordées à un essai : au-delà, la file l'interrompt. */
    public int $timeout = 60;

    /**
     * Un essai resté « en cours » plus longtemps a été interrompu (serveur redémarré…) : on le reprend.
     * Plus que $timeout, sinon deux essais se croiseraient ; moins que 65 s, sinon la relance de la
     * file (90 s après le début, soit 65 s après l'enregistrement du transfert) passerait son tour.
     */
    private const INTERRUPTED_AFTER = 62;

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
            $interrupted = $payout?->status === PayoutStatus::Processing
                && $payout->updated_at->lt(now()->subSeconds(self::INTERRUPTED_AFTER));
            if ($payout?->status !== PayoutStatus::Pending && ! $interrupted) {
                return null;
            }
            $payout->update(['status' => PayoutStatus::Processing, 'attempts' => $payout->attempts + 1]);

            return $payout;
        });

        if (! $payout) {
            return;
        }

        try {
            if (! $payout->provider_payout_id) {
                $payout->update(['provider_payout_id' => $gateway->createPayout($payout)]);
            }
            $status = $gateway->startPayout($payout);
        } catch (Throwable $e) {
            $payout->update(['status' => PayoutStatus::Pending, 'last_error' => $e->getMessage()]);
            throw $e; // la file réessaie selon backoff()
        }

        if ($status === PayoutStatus::Failed) {
            // Transfert refusé : une personne vérifie avant de relancer, sous une nouvelle référence
            $refused = $payout->provider_payout_id;
            $payout->update(['provider_payout_id' => null, 'provider_reference' => "{$payout->idempotency_key}-r{$payout->attempts}"]);
            $this->failed(new PaymentGatewayException("transfert {$refused} refusé par l'agrégateur. Vérifiez le numéro du partenaire, puis relancez."));

            return;
        }

        $payout->update(['status' => PayoutStatus::Sent, 'sent_at' => now(), 'last_error' => null]);
        $notifications->payoutSent($payout);
    }

    public function failed(?Throwable $e): void
    {
        $payout = Payout::find($this->payoutId);
        $payout?->update(['status' => PayoutStatus::Failed, 'last_error' => $e?->getMessage()]);

        if ($payout) {
            $warning = $payout->provider_payout_id
                ? " Le transfert {$payout->provider_payout_id} existe chez l'agrégateur et a pu partir : ne versez rien à la main avant de l'y avoir vérifié. « Relancer » ne le paiera pas deux fois."
                : '';
            app(NotificationService::class)->alertAdmin("Échec du reversement {$payout->idempotency_key} ({$payout->net_amount} FCFA) : {$e?->getMessage()}{$warning}");
        }
    }
}
