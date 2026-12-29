<?php

namespace App\Services\Payments\Gateways;

use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\PayoutStatus;
use App\Exceptions\PaymentGatewayException;
use App\Models\Payment;
use App\Models\Payout;
use App\Services\Payments\Contracts\PaymentGateway;
use App\Services\Payments\TransactionState;
use App\Services\Payments\WebhookPayload;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

/**
 * Agrégateur simulé pour le développement local et les tests (PAYMENT_GATEWAY=fake).
 * Signature : HMAC-SHA256 du corps brut avec APP_KEY, en-tête X-Fake-Signature.
 *
 * fetchTransaction() renvoie le dernier statut reçu par webhook signé pour la transaction,
 * avec le montant du paiement en base. Les tests peuvent imposer un autre état avec
 * FakeGateway::setTransaction() (paiement encore en attente, montant falsifié…) ou simuler
 * une panne avec FakeGateway::$unreachable.
 */
class FakeGateway implements PaymentGateway
{
    public function name(): string
    {
        return 'fake';
    }

    public function createTransaction(Payment $payment): string
    {
        if (self::$unreachable) {
            throw new PaymentGatewayException('Agrégateur simulé injoignable.');
        }

        return 'fake_tx_'.Str::lower(Str::random(12));
    }

    public function requestPayment(Payment $payment): ?string
    {
        // Carte : page de paiement simulée = retour direct sur la PWA (le webhook se simule à la main)
        return $payment->method === PaymentMethod::Card
            ? rtrim((string) config('platform.frontend_url'), '/')."/paiement/retour/{$payment->reference}?simulation=1"
            : null;
    }

    public function verifyWebhookSignature(Request $request): bool
    {
        $expected = hash_hmac('sha256', $request->getContent(), (string) config('app.key'));

        return hash_equals($expected, (string) $request->header('X-Fake-Signature'));
    }

    public function parseWebhook(Request $request): WebhookPayload
    {
        // Simule l'état côté agrégateur, relu ensuite par fetchTransaction()
        if ($tx = $request->input('transaction_id')) {
            Cache::put("fake_tx_status:{$tx}", (string) $request->input('status'), now()->addDay());
            Cache::put("fake_tx_fee:{$tx}", (int) $request->input('fee', 0), now()->addDay());
        }

        return new WebhookPayload(
            eventId: (string) $request->input('id'),
            type: (string) $request->input('type', 'transaction.approved'),
            transactionId: $request->input('transaction_id'),
            status: PaymentStatus::tryFrom((string) $request->input('status')),
            fee: (int) $request->input('fee', 0),
            raw: $request->all(),
        );
    }

    /** @var array<string, TransactionState> */
    private static array $transactions = [];

    public static bool $unreachable = false;

    public static function setTransaction(string $transactionId, ?PaymentStatus $status, ?int $amount = null): void
    {
        $amount ??= (int) Payment::where('provider_transaction_id', $transactionId)->value('amount');
        self::$transactions[$transactionId] = new TransactionState($status, $amount);
    }

    public static function reset(): void
    {
        self::$transactions = [];
        self::$unreachable = false;
    }

    public function fetchTransaction(string $transactionId): TransactionState
    {
        if (self::$unreachable) {
            throw new PaymentGatewayException('Agrégateur simulé injoignable.');
        }
        if (isset(self::$transactions[$transactionId])) {
            return self::$transactions[$transactionId];
        }

        return new TransactionState(
            status: PaymentStatus::tryFrom((string) Cache::get("fake_tx_status:{$transactionId}")),
            amount: (int) Payment::where('provider_transaction_id', $transactionId)->value('amount'),
            fee: (int) Cache::get("fake_tx_fee:{$transactionId}", 0),
        );
    }

    public function createPayout(Payout $payout): string
    {
        return 'fake_po_'.$payout->providerReference();
    }

    public function startPayout(Payout $payout): PayoutStatus
    {
        return PayoutStatus::Sent;
    }
}
