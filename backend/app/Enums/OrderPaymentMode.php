<?php

namespace App\Enums;

/** Commande payée en ligne (Mobile Money, carte) ou au vendeur au moment du retrait. */
enum OrderPaymentMode: string
{
    case Online = 'online';
    case OnSite = 'on_site';

    public function label(): string
    {
        return match ($this) {
            self::Online => 'Payée en ligne',
            self::OnSite => 'À payer sur place',
        };
    }
}
