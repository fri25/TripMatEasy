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
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Intégration FedaPay : MTN MoMo et Moov Money (demande directe sur le téléphone), carte
 * bancaire (redirection vers FedaPay Checkout, si activée sur le compte et FEDAPAY_CARD_ENABLED).
 *
 * FedaPay ne documente aucune clé d'idempotence : une écriture n'est jamais renvoyée à l'aveugle.
 * L'argent bouge à deux moments seulement, toujours sur un identifiant déjà enregistré chez nous :
 * la demande envoyée au téléphone (requestPayment) et le départ du transfert (startPayout).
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

    public function createTransaction(Payment $payment): string
    {
        $customer = array_filter([
            'firstname' => $payment->payer?->name ?? 'Client',
            'email' => $payment->payer?->email,
            // Numéro béninois seulement : un visiteur étranger paie par carte sans numéro local
            'phone_number' => $payment->payer_phone && str_starts_with($payment->payer_phone, '+229')
                ? ['number' => $payment->payer_phone, 'country' => 'bj'] : null,
        ]);

        $response = $this->write(8)->post('/transactions', [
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

        return (string) $transaction['id'];
    }

    public function requestPayment(Payment $payment): ?string
    {
        $token = $this->write(6)->post("/transactions/{$payment->provider_transaction_id}/token")->throw();

        if ($payment->method === PaymentMethod::Card) {
            // Carte : page de paiement sécurisée FedaPay (Visa, Mastercard, 3-D Secure)
            $url = $token->json('url');
            if (! is_string($url) || ! str_starts_with($url, 'https://')) {
                throw new PaymentGatewayException('FedaPay n\'a pas renvoyé d\'adresse de paiement par carte.');
            }

            return $url;
        }

        // Mobile Money « sans redirection » : la demande arrive directement sur le téléphone
        try {
            $response = $this->write(10)->post('/'.$this->mode($payment->method), [
                'token' => $token->json('token'),
                'phone_number' => ['number' => $payment->payer_phone, 'country' => 'bj'],
            ]);
            $unanswered = $response->serverError() ? "HTTP {$response->status()}" : null;
        } catch (ConnectionException $e) {
            $unanswered = $e->getMessage();
        }

        if ($unanswered) {
            // Le client a peut-être la demande sous les yeux : le webhook ou la réconciliation trancheront
            Log::warning("Paiement {$payment->reference} : demande envoyée au téléphone, réponse FedaPay perdue", ['error' => $unanswered]);

            return null;
        }
        $response->throw(); // refus clair (numéro invalide…) : rien n'a été demandé au client

        return null;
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
        $response = $this->read()->get('/transactions/'.rawurlencode($transactionId));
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

    public function createPayout(Payout $payout): string
    {
        // Un essai précédent a pu créer le transfert sans que la réponse nous parvienne
        if ($payout->attempts > 1 && $id = $this->findPayout($payout)) {
            return $id;
        }

        $response = $this->write(8)->post('/payouts', [
            'amount' => $payout->net_amount,
            'currency' => ['iso' => 'XOF'],
            'mode' => $this->mode($payout->payout_method),
            'merchant_reference' => $payout->providerReference(),
            'customer' => [
                'firstname' => $payout->partner->name,
                'phone_number' => ['number' => $payout->payout_phone, 'country' => 'bj'],
            ],
        ]);
        // Référence déjà utilisée : c'est notre propre transfert
        if ($response->clientError() && $payout->attempts <= 1 && $id = $this->findPayout($payout)) {
            return $id;
        }

        $id = $this->payoutIn($response->throw())['id'] ?? null;
        if (! $id) {
            throw new PaymentGatewayException('Réponse FedaPay inattendue à la création du transfert.');
        }

        return (string) $id;
    }

    public function startPayout(Payout $payout): PayoutStatus
    {
        $id = (string) $payout->provider_payout_id;
        $response = $this->read()->get('/payouts/'.rawurlencode($id));
        if (! $response->successful()) {
            throw new PaymentGatewayException("Transfert FedaPay {$id} illisible (HTTP {$response->status()}) : rien n'est envoyé sans connaître son état.");
        }
        $remote = $this->payoutIn($response);
        if ((string) ($remote['id'] ?? '') !== $id) {
            throw new PaymentGatewayException("Réponse FedaPay inattendue pour le transfert {$id}.");
        }

        switch ($remote['status'] ?? null) {
            case 'scheduled':
            case 'started':
            case 'processing':
            case 'sent':
                return PayoutStatus::Sent; // déjà parti lors d'un essai précédent : surtout ne pas recommencer
            case 'failed':
                return PayoutStatus::Failed;
            case 'pending':
                $this->write(10)->put('/payouts/start', ['payouts' => [[
                    'id' => ctype_digit($id) ? (int) $id : $id,
                    // Numéro actuel : il a pu être corrigé depuis la création du transfert
                    'phone_number' => ['number' => $payout->payout_phone, 'country' => 'bj'],
                ]]])->throw();

                return PayoutStatus::Sent;
            default:
                throw new PaymentGatewayException("État inconnu du transfert FedaPay {$id} : « ".($remote['status'] ?? 'absent').' ».');
        }
    }

    /** Transfert déjà créé chez FedaPay avec la référence de ce reversement ; null s'il n'existe pas. */
    private function findPayout(Payout $payout): ?string
    {
        $reference = $payout->providerReference();
        $response = $this->read()->get('/payouts/merchant/'.rawurlencode($reference));
        if ($response->notFound()) {
            return null;
        }
        if (! $response->successful()) {
            throw new PaymentGatewayException("FedaPay injoignable : impossible de vérifier si le transfert {$reference} existe déjà (HTTP {$response->status()}).");
        }

        $remote = $this->payoutIn($response);
        if (! $remote) {
            return null;
        }
        if (! isset($remote['id']) || (int) ($remote['amount'] ?? 0) !== (int) $payout->net_amount) {
            throw new PaymentGatewayException("Le transfert FedaPay trouvé pour {$reference} ne correspond pas au reversement ({$payout->net_amount} FCFA).");
        }

        return (string) $remote['id'];
    }

    private function payoutIn(Response $response): array
    {
        return (array) ($response->json('v1/payout') ?? $response->json('payout') ?? []);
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

    /** Lecture : sans effet, donc rejouée une fois. */
    private function read(): PendingRequest
    {
        return $this->http(8)->retry(2, 500, throw: false);
    }

    /**
     * Écriture : envoyée une seule fois. Les délais tiennent dans les 30 s accordées à une page
     * (création 8 s + jeton 6 s + téléphone 10 s) et dans la minute accordée à une tâche de fond.
     */
    private function write(int $seconds): PendingRequest
    {
        return $this->http($seconds);
    }

    private function http(int $seconds): PendingRequest
    {
        return Http::baseUrl($this->config['base_url'])
            ->withToken((string) $this->config['secret_key'])
            ->acceptJson()
            ->connectTimeout(5)
            ->timeout($seconds);
    }
}
