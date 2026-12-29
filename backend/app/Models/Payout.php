<?php

namespace App\Models;

use App\Enums\PaymentMethod;
use App\Enums\PayoutStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * Part reversée à un partenaire (90 % par défaut) pour un paiement donné.
 */
class Payout extends Model
{
    protected $fillable = [
        'payment_id', 'partner_id', 'source_type', 'source_id', 'gross_amount', 'commission_rate',
        'commission_amount', 'net_amount', 'payout_phone', 'payout_method', 'idempotency_key',
        'provider_payout_id', 'provider_reference', 'status', 'attempts', 'last_error', 'sent_at', 'release_on', 'released_at', 'cancel_reason',
    ];

    protected function casts(): array
    {
        return [
            'status' => PayoutStatus::class,
            'released_at' => 'datetime',
            'payout_method' => PaymentMethod::class,
            'commission_rate' => 'decimal:2',
            'sent_at' => 'datetime',
        ];
    }

    /**
     * Référence envoyée à l'agrégateur, unique par transfert. Elle ne change que si l'agrégateur a
     * refusé le transfert précédent (voir ProcessPayout).
     */
    public function providerReference(): string
    {
        return $this->provider_reference ?? $this->idempotency_key;
    }

    public function payment(): BelongsTo
    {
        return $this->belongsTo(Payment::class);
    }

    public function partner(): BelongsTo
    {
        return $this->belongsTo(Partner::class);
    }

    public function source(): MorphTo
    {
        return $this->morphTo();
    }
}
