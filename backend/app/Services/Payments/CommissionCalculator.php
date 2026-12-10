<?php

namespace App\Services\Payments;

use App\Models\Partner;
use App\Models\Setting;

/**
 * Répartition d'un montant encaissé : commission plateforme (10 % par défaut)
 * et part reversée au partenaire (90 %). Montants entiers en FCFA.
 *
 * Les frais de l'agrégateur sont supportés par la plateforme : ils réduisent la
 * marge, jamais la part du partenaire (CDC 5 et 8).
 */
class CommissionCalculator
{
    public function currentRate(?Partner $partner = null): float
    {
        if ($partner?->commission_rate !== null) {
            return (float) $partner->commission_rate;
        }

        return (float) Setting::get('commission_rate', config('platform.commission.default_rate'));
    }

    /**
     * @return array{gross:int, rate:float, commission:int, net:int}
     */
    public function split(int $gross, float $rate): array
    {
        $commission = (int) round($gross * $rate / 100);

        return [
            'gross' => $gross,
            'rate' => $rate,
            'commission' => $commission,
            'net' => $gross - $commission,
        ];
    }

    /** Marge réelle de la plateforme une fois les frais de l'agrégateur déduits. */
    public function platformMargin(int $totalCommission, int $providerFees): int
    {
        return $totalCommission - $providerFees;
    }
}
