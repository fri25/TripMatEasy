<?php

namespace App\Services\Payments\Contracts;

use App\Exceptions\PaymentGatewayException;
use App\Models\Payment;
use App\Models\Payout;
use App\Services\Payments\TransactionState;
use App\Services\Payments\WebhookPayload;
use Illuminate\Http\Request;

/**
 * Abstraction de l'agrégateur Mobile Money (FedaPay ou équivalent, CDC 7).
 * Changer d'agrégateur = écrire une nouvelle implémentation de cette interface.
 */
interface PaymentGateway
{
    public function name(): string;

    /**
     * Crée la transaction chez l'agrégateur et déclenche la demande de confirmation
     * sur le téléphone du payeur. Retourne l'identifiant de transaction de l'agrégateur.
     */
    public function initiate(Payment $payment): string;

    /** Vérifie la signature du webhook (CDC 5.4 et 6 : sécurité). */
    public function verifyWebhookSignature(Request $request): bool;

    public function parseWebhook(Request $request): WebhookPayload;

    /**
     * Relit la transaction chez l'agrégateur. Un webhook n'est qu'un signal : on ne
     * confirme un paiement que sur cet état. Lève une exception si l'agrégateur est injoignable.
     *
     * @throws PaymentGatewayException
     */
    public function fetchTransaction(string $transactionId): TransactionState;

    /**
     * Transfert sortant vers le Mobile Money du partenaire. Doit être idempotent côté
     * agrégateur via la clé fournie. Retourne l'identifiant du transfert.
     */
    public function sendPayout(Payout $payout): string;
}
