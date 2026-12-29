<?php

namespace App\Services\Payments;

use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\PayoutStatus;
use App\Events\PaymentApproved;
use App\Exceptions\PaymentGatewayException;
use App\Jobs\ProcessPayout;
use App\Models\Concerns\Payable;
use App\Models\Partner;
use App\Models\Payment;
use App\Models\Payout;
use App\Models\User;
use App\Services\Notifications\NotificationService;
use App\Services\Payments\Contracts\PaymentGateway;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Cycle de vie d'un paiement (CDC 5) :
 * 1. initiate()        → transaction créée chez l'agrégateur, identifiant ENREGISTRÉ, puis demande
 *    envoyée au téléphone : une confirmation retrouve donc toujours son paiement
 * 2. webhook signé     → file « webhooks » → syncWithGateway() : l'état est RELU chez
 *    l'agrégateur (statut + montant) avant handleStatus(). Le contenu du webhook ne suffit
 *    jamais à confirmer un paiement. Même chemin pour la réconciliation (payments:reconcile).
 * 3. approved          → objet marqué payé, parts 90 % créées, reversements mis en file
 * 4. reçus + notifications via l'évènement PaymentApproved
 *
 * Idempotence : verrou sur la ligne du paiement + clé unique par part de reversement,
 * un même paiement n'est donc jamais reversé deux fois.
 */
class PaymentService
{
    public function __construct(
        private readonly PaymentGateway $gateway,
        private readonly CommissionCalculator $commission,
        private readonly PayoutRelease $release,
    ) {}

    /**
     * @param  Model&Payable  $payable
     */
    public function initiate(Model $payable, PaymentMethod $method, ?string $phone, ?User $payer): Payment
    {
        /** @var Payment $payment */
        $payment = $payable->payments()->create([
            'payer_id' => $payer?->id,
            'amount' => $payable->amountDue(),
            'currency' => config('platform.currency'),
            'method' => $method,
            'payer_phone' => $phone,
            'provider' => $this->gateway->name(),
            'status' => PaymentStatus::Pending,
        ]);

        try {
            // L'identifiant d'abord : dès la demande suivante, le client peut être débité
            $payment->update(['provider_transaction_id' => $this->gateway->createTransaction($payment)]);
            $payment->update(['checkout_url' => $this->gateway->requestPayment($payment)]);
        } catch (Throwable $e) {
            // Agrégateur injoignable avant la demande, ou demande refusée : rien n'a été débité (une
            // demande sans réponse, elle, reste en attente). Le paiement est marqué en échec technique
            // (il ne compte pas dans les essais du client) et l'admin est prévenu.
            $payment->update(['status' => PaymentStatus::Failed, 'provider_payload' => ['error' => mb_substr($e->getMessage(), 0, 500)]]);
            $failures = Payment::where('status', PaymentStatus::Failed)->where('created_at', '>=', now()->subHour())->count();
            app(NotificationService::class)->alertAdmin(
                "Paiements impossibles : {$this->gateway->name()} ne répond pas ({$failures} échec(s) technique(s) en 1 h). Dernière erreur : {$e->getMessage()}",
                throttleKey: 'gateway-initiate',
            );

            throw new PaymentGatewayException('Le paiement Mobile Money est momentanément indisponible. Réessayez dans quelques minutes.', previous: $e);
        }

        return $payment;
    }

    /**
     * Relit la transaction chez l'agrégateur et applique son état.
     * Lève une exception si l'agrégateur est injoignable (la file réessaiera).
     *
     * @return Payment|null le paiement s'il vient d'être confirmé
     */
    public function syncWithGateway(string $transactionId, array $raw = []): ?Payment
    {
        $payment = Payment::where('provider_transaction_id', $transactionId)->first();
        if ($payment?->status === PaymentStatus::Approved) {
            return null; // déjà confirmé : pas besoin d'interroger l'agrégateur
        }

        $state = $this->gateway->fetchTransaction($transactionId);
        $payment ??= $this->claimByReference($transactionId, $state->merchantReference);
        if (! $payment) {
            Log::warning('Paiement : transaction inconnue', ['transaction_id' => $transactionId, 'reference' => $state->merchantReference]);

            return null;
        }
        if ($state->status === null) {
            return null; // toujours en attente chez l'agrégateur
        }

        if ($state->status === PaymentStatus::Approved
            && ($state->amount !== (int) $payment->amount
                || ($state->merchantReference !== null && $state->merchantReference !== $payment->reference))) {
            $message = "Paiement {$payment->reference} NON confirmé : l'agrégateur indique {$state->amount} {$payment->currency}"
                ." (réf. {$state->merchantReference}) au lieu de {$payment->amount} (réf. {$payment->reference}).";
            Log::critical($message, ['transaction_id' => $transactionId]);
            app(NotificationService::class)->alertAdmin($message);

            return null;
        }

        return $this->handleStatus($transactionId, $state->status, $state->fee, $raw ?: $state->raw);
    }

    /**
     * Transaction dont la réponse à la création s'est perdue : le paiement n'a pas d'identifiant,
     * mais sa référence, relue chez l'agrégateur, le désigne sans ambiguïté.
     */
    private function claimByReference(string $transactionId, ?string $reference): ?Payment
    {
        $claimed = $reference ? Payment::where('reference', $reference)->where('provider', $this->gateway->name())
            ->whereNull('provider_transaction_id')->update(['provider_transaction_id' => $transactionId]) : 0;

        return $claimed ? Payment::where('provider_transaction_id', $transactionId)->first() : null;
    }

    public function handleStatus(string $transactionId, PaymentStatus $status, int $fee, array $raw): ?Payment
    {
        $payment = DB::transaction(function () use ($transactionId, $status, $fee, $raw) {
            $payment = Payment::where('provider_transaction_id', $transactionId)->lockForUpdate()->first();
            if (! $payment || $payment->status === PaymentStatus::Approved) {
                return null; // inconnu ou déjà traité : rien à faire
            }

            $payment->update([
                'status' => $status,
                'provider_fee' => $fee,
                'provider_payload' => $raw,
                'paid_at' => $status === PaymentStatus::Approved ? now() : null,
            ]);

            if ($status !== PaymentStatus::Approved) {
                return null;
            }

            $payable = $payment->payable;
            if ($refundReason = $payable->markAsPaid($payment)) {
                // Argent reçu mais objet impossible à honorer : aucun reversement, à rembourser
                $payment->update(['refund_reason' => $refundReason, 'refund_required_at' => now()]);

                return $payment;
            }
            $this->createPayouts($payment, $payable->payoutShares());

            return $payment;
        });

        if (in_array($status, [PaymentStatus::Declined, PaymentStatus::Cancelled], true)) {
            $this->paymentFailed($transactionId, $status);
        }

        if ($payment?->refund_required_at) {
            $this->refundRequired($payment);

            return null;
        }

        if ($payment) {
            foreach ($payment->payouts()->where('status', PayoutStatus::Pending)->get() as $payout) {
                ProcessPayout::dispatch($payout->id);
            }
            PaymentApproved::dispatch($payment);
        }

        return $payment;
    }

    /** Paiement refusé ou annulé : alerte regroupée (une au plus toutes les 10 minutes). */
    private function paymentFailed(string $transactionId, PaymentStatus $status): void
    {
        $payment = Payment::where('provider_transaction_id', $transactionId)->first();
        if (! $payment || $payment->status !== $status) {
            return; // un paiement déjà approuvé n'est pas rétrogradé (voir handleStatus)
        }
        $recent = Payment::whereIn('status', [PaymentStatus::Declined, PaymentStatus::Cancelled, PaymentStatus::Failed])
            ->where('updated_at', '>=', now()->subHour())->count();

        app(NotificationService::class)->alertAdmin(
            "Paiement échoué ({$status->label()}) : {$payment->reference}, {$payment->amount} {$payment->currency}, {$payment->payer_phone}. "
            ."{$recent} paiement(s) échoué(s) sur la dernière heure : voir « À traiter ».",
            throttleKey: 'payment-failed',
        );
    }

    private function refundRequired(Payment $payment): void
    {
        $notifications = app(NotificationService::class);
        $notifications->alertAdmin(
            "À REMBOURSER : {$payment->amount} {$payment->currency} payés par {$payment->payer_phone} "
            ."(paiement {$payment->reference}, transaction {$payment->provider_transaction_id}). {$payment->refund_reason}"
        );
        $notifications->paymentToRefund($payment);
    }

    /**
     * @param  list<array{partner: Partner, amount: int, source: Model}>  $shares
     */
    private function createPayouts(Payment $payment, array $shares): void
    {
        foreach ($shares as $share) {
            $partner = $share['partner'];
            $split = $this->commission->split($share['amount'], $this->commission->currentRate($partner));
            $key = sprintf('pay%d-%s%d', $payment->id, class_basename($share['source']), $share['source']->getKey());

            $releaseOn = $this->release->releaseOnFor($share['source']);

            Payout::firstOrCreate(['idempotency_key' => $key], [
                'payment_id' => $payment->id,
                'partner_id' => $partner->id,
                'source_type' => $share['source']->getMorphClass(),
                'source_id' => $share['source']->getKey(),
                'gross_amount' => $split['gross'],
                'commission_rate' => $split['rate'],
                'commission_amount' => $split['commission'],
                'net_amount' => $split['net'],
                'payout_phone' => $partner->payout_phone,
                'payout_method' => $partner->payout_method,
                // Programmé (on_hold) jusqu'à l'arrivée, au départ ou à la livraison : PayoutRelease
                'status' => $this->release->initialStatus($releaseOn),
                'release_on' => $releaseOn,
                'released_at' => $releaseOn === 'immediate' ? now() : null,
            ]);
        }
    }
}
