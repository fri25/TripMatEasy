<?php

namespace App\Services\Payments\Contracts;

use App\Enums\PayoutStatus;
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
     * Crée la transaction et renvoie son identifiant. Rien n'est encore demandé au client :
     * aucun débit n'est possible à ce stade.
     *
     * @throws PaymentGatewayException
     */
    public function createTransaction(Payment $payment): string;

    /**
     * Sollicite le client : demande de confirmation sur son téléphone (Mobile Money, renvoie null)
     * ou adresse de la page de paiement sécurisée (carte). provider_transaction_id doit déjà être
     * ENREGISTRÉ : à partir d'ici, le client peut être débité.
     *
     * Une demande restée sans réponse est peut-être arrivée sur le téléphone : ce n'est pas une
     * erreur, le paiement reste en attente. Une exception signifie que rien n'a pu être débité.
     */
    public function requestPayment(Payment $payment): ?string;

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
     * Crée le transfert vers le Mobile Money du partenaire, ou retrouve celui d'un essai précédent
     * resté sans réponse. Renvoie son identifiant. L'argent ne part pas encore.
     */
    public function createPayout(Payout $payout): string;

    /**
     * Fait partir le transfert provider_payout_id (déjà ENREGISTRÉ), sauf s'il est déjà parti.
     * Peut donc être rappelé sans risque après une coupure.
     *
     * @return PayoutStatus Sent (accepté par l'agrégateur) ou Failed (transfert refusé, rien n'est parti)
     */
    public function startPayout(Payout $payout): PayoutStatus;
}
