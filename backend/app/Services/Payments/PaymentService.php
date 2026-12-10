<?php

namespace App\Services\Payments;

use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\PayoutStatus;
use App\Events\PaymentApproved;
use App\Jobs\ProcessPayout;
use App\Models\Payment;
use App\Models\Payout;
use App\Models\User;
use App\Services\Payments\Contracts\PaymentGateway;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

/**
 * Cycle de vie d'un paiement (CDC 5) :
 * 1. initiate()        → transaction créée chez l'agrégateur, demande envoyée au téléphone
 * 2. webhook vérifié   → handleStatus()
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
    ) {}

    /**
     * @param  Model&\App\Models\Concerns\Payable  $payable
     */
    public function initiate(Model $payable, PaymentMethod $method, string $phone, ?User $payer): Payment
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

        $payment->update(['provider_transaction_id' => $this->gateway->initiate($payment)]);

        return $payment;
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
            $payable->markAsPaid();
            $this->createPayouts($payment, $payable->payoutShares());

            return $payment;
        });

        if ($payment) {
            foreach ($payment->payouts()->where('status', PayoutStatus::Pending)->get() as $payout) {
                ProcessPayout::dispatch($payout->id);
            }
            PaymentApproved::dispatch($payment);
        }

        return $payment;
    }

    /**
     * @param  list<array{partner: \App\Models\Partner, amount: int, source: Model}>  $shares
     */
    private function createPayouts(Payment $payment, array $shares): void
    {
        foreach ($shares as $share) {
            $partner = $share['partner'];
            $split = $this->commission->split($share['amount'], $this->commission->currentRate($partner));
            $key = sprintf('pay%d-%s%d', $payment->id, class_basename($share['source']), $share['source']->getKey());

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
                'status' => PayoutStatus::Pending,
            ]);
        }
    }
}
