<?php

namespace App\Services\Payments;

/**
 * Transaction créée chez l'agrégateur.
 * - Mobile Money : la demande arrive directement sur le téléphone, pas d'adresse.
 * - Carte : le client est redirigé vers la page de paiement sécurisée ($checkoutUrl).
 */
final readonly class GatewayInitiation
{
    public function __construct(
        public string $transactionId,
        public ?string $checkoutUrl = null,
    ) {}
}
