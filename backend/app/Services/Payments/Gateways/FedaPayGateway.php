<?php

namespace App\Services\Payments\Gateways;

use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Exceptions\PaymentGatewayException;
use App\Models\Payment;
use App\Models\Payout;
use App\Services\Payments\Contracts\PaymentGateway;
use App\Services\Payments\GatewayInitiation;
use App\Services\Payments\TransactionState;
use App\Services\Payments\WebhookPayload;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

/**
 * Intégration FedaPay : MTN MoMo et Moov Money (demande directe sur le téléphone), carte
 * bancaire (redirection vers FedaPay Checkout, si activée sur le compte et FEDAPAY_CARD_ENABLED).
 *
 * À valider avec FedaPay avant la mise en production (CDC 5, « À vérifier ») :
 * disponibilité des payouts par API sur le compte, frais par transaction et par
 * transfert, délais de versement, format exact de la signature des webhooks.
 */
class FedaPayGateway implements PaymentGateway
{
    public function __construct(private readonly array $config) {}

    public function name(): string
    {
        return 'fedapay';
    }

    public function initiate(Payment $payment): GatewayInitiation
    {
        $card = $payment->method === PaymentMethod::Card;
        $customer = array_filter([
            'firstname' => $payment->payer?->name ?? 'Client',
            'email' => $payment->payer?->email,
            // Numéro béninois seulement : un visiteur étranger paie par carte sans numéro local
            'phone_number' => $payment->payer_phone && str_starts_with($payment->payer_phone, '+229')
                ? ['number' => $payment->payer_phone, 'country' => 'bj'] : null,
        ]);

        $response = $this->http()->post('/transactions', [
            'description' => "Paiement {$payment->reference}",
            'amount' => $payment->amount,
            'currency' => ['iso' => $payment->currency],
            // Retour du client après la page de paiement (carte) : la PWA attend la confirmation
            'callback_url' => rtrim((string) $this->config['callback_url'], '/').'/'.$payment->reference,
            'merchant_reference' => $payment->reference,
            'customer' => $customer,
        ]);

        $transaction = $response->throw()->json('v1/transaction') ?? $response->json('transaction');
        if (! isset($transaction['id'])) {
            throw new PaymentGatewayException('Réponse FedaPay inattendue à la création de transaction.');
        }

        $token = $this->http()->post("/transactions/{$transaction['id']}/token")->throw();

        if ($card) {
            // Carte : page de paiement sécurisée FedaPay (Visa, Mastercard, 3-D Secure)
            $url = $token->json('url');
            if (! is_string($url) || ! str_starts_with($url, 'https://')) {
                throw new PaymentGatewayException('FedaPay n\'a pas renvoyé d\'adresse de paiement par carte.');
            }

            return new GatewayInitiation((string) $transaction['id'], $url);
        }

        // Mobile Money « sans redirection » : la demande arrive directement sur le téléphone
        $this->http()->post('/'.$this->mode($payment->method), [
            'token' => $token->json('token'),
            'phone_number' => ['number' => $payment->payer_phone, 'country' => 'bj'],
        ])->throw();

        return new GatewayInitiation((string) $transaction['id']);
    }

    public function verifyWebhookSignature(Request $request): bool
    {
        // En-tête au format « t=<timestamp>,s=<hmac> », HMAC-SHA256 de "<t>.<corps brut>"
        $header = (string) $request->header('X-FEDAPAY-SIGNATURE', '');
        $parts = collect(explode(',', $header))
            ->mapWithKeys(function (string $part) {
                [$k, $v] = array_pad(explode('=', $part, 2), 2, null);

                return [trim((string) $k) => $v];
            });

        $timestamp = $parts->get('t');
        $signature = $parts->get('s');
        $secret = $this->config['webhook_secret'] ?? null;

        if (! $timestamp || ! $signature || ! $secret) {
            return false;
        }
        // Refuse les rejeux trop anciens (5 minutes)
        if (abs(time() - (int) $timestamp) > 300) {
            return false;
        }

        $expected = hash_hmac('sha256', $timestamp.'.'.$request->getContent(), $secret);

        return hash_equals($expected, $signature);
    }

    public function parseWebhook(Request $request): WebhookPayload
    {
        $event = $request->json()->all();
        $entity = $event['entity'] ?? [];

        return new WebhookPayload(
            eventId: (string) ($event['id'] ?? sha1($request->getContent())),
            type: (string) ($event['name'] ?? 'unknown'),
            transactionId: isset($entity['id']) ? (string) $entity['id'] : null,
            status: $this->status($entity['status'] ?? null),
            fee: (int) ($entity['fees'] ?? 0),
            raw: $event,
        );
    }

    public function fetchTransaction(string $transactionId): TransactionState
    {
        $response = $this->http()->get('/transactions/'.rawurlencode($transactionId));
        if (! $response->successful()) {
            throw new PaymentGatewayException("FedaPay injoignable ou transaction {$transactionId} introuvable (HTTP {$response->status()}).");
        }

        $transaction = $response->json('v1/transaction') ?? $response->json('transaction');
        if (! isset($transaction['id'], $transaction['amount'], $transaction['status'])) {
            throw new PaymentGatewayException("Réponse FedaPay inattendue pour la transaction {$transactionId}.");
        }
        if ((string) $transaction['id'] !== $transactionId) {
            throw new PaymentGatewayException("FedaPay a renvoyé la transaction {$transaction['id']} au lieu de {$transactionId}.");
        }

        return new TransactionState(
            status: $this->status($transaction['status']),
            amount: (int) $transaction['amount'],
            fee: (int) ($transaction['fees'] ?? 0),
            merchantReference: $transaction['merchant_reference'] ?? null,
            raw: $transaction,
        );
    }

    public function sendPayout(Payout $payout): string
    {
        $response = $this->http()
            ->withHeaders(['Idempotency-Key' => $payout->idempotency_key])
            ->post('/payouts', [
                'amount' => $payout->net_amount,
                'currency' => ['iso' => 'XOF'],
                'mode' => $this->mode($payout->payout_method),
                'merchant_reference' => $payout->idempotency_key,
                'customer' => [
                    'firstname' => $payout->partner->name,
                    'phone_number' => ['number' => $payout->payout_phone, 'country' => 'bj'],
                ],
            ])->throw();

        $id = $response->json('v1/payout.id') ?? $response->json('payout.id');
        if (! $id) {
            throw new PaymentGatewayException('Réponse FedaPay inattendue à la création du transfert.');
        }

        $this->http()->put('/payouts/start', ['payouts' => [['id' => $id]]])->throw();

        return (string) $id;
    }

    /** Statut FedaPay → statut interne ; null = encore en attente (pending). */
    private function status(?string $status): ?PaymentStatus
    {
        return match ($status) {
            'approved', 'transferred' => PaymentStatus::Approved,
            'declined' => PaymentStatus::Declined,
            'canceled', 'cancelled' => PaymentStatus::Cancelled,
            'refunded' => PaymentStatus::Refunded,
            default => null,
        };
    }

    private function mode(PaymentMethod $method): string
    {
        return match ($method) {
            PaymentMethod::MtnMomo => 'mtn_open',
            PaymentMethod::MoovMoney => 'moov',
            default => throw new PaymentGatewayException("Mode {$method->value} non géré par Mobile Money."),
        };
    }

    private function http(): PendingRequest
    {
        return Http::baseUrl($this->config['base_url'])
            ->withToken((string) $this->config['secret_key'])
            ->acceptJson()
            ->timeout(20)
            ->retry(2, 500, throw: false);
    }
}
