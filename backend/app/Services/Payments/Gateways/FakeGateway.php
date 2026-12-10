<?php

namespace App\Services\Payments\Gateways;

use App\Enums\PaymentStatus;
use App\Models\Payment;
use App\Models\Payout;
use App\Services\Payments\Contracts\PaymentGateway;
use App\Services\Payments\WebhookPayload;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * Agrégateur simulé pour le développement local et les tests (PAYMENT_GATEWAY=fake).
 * Signature : HMAC-SHA256 du corps brut avec APP_KEY, en-tête X-Fake-Signature.
 */
class FakeGateway implements PaymentGateway
{
    public function name(): string
    {
        return 'fake';
    }

    public function initiate(Payment $payment): string
    {
        return 'fake_tx_'.Str::lower(Str::random(12));
    }

    public function verifyWebhookSignature(Request $request): bool
    {
        $expected = hash_hmac('sha256', $request->getContent(), (string) config('app.key'));

        return hash_equals($expected, (string) $request->header('X-Fake-Signature'));
    }

    public function parseWebhook(Request $request): WebhookPayload
    {
        return new WebhookPayload(
            eventId: (string) $request->input('id'),
            type: (string) $request->input('type', 'transaction.approved'),
            transactionId: $request->input('transaction_id'),
            status: PaymentStatus::tryFrom((string) $request->input('status')),
            fee: (int) $request->input('fee', 0),
            raw: $request->all(),
        );
    }

    public function sendPayout(Payout $payout): string
    {
        return 'fake_po_'.$payout->idempotency_key;
    }
}
