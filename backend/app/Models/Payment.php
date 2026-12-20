<?php

namespace App\Models;

use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphOne;
use Illuminate\Database\Eloquent\Relations\MorphTo;

class Payment extends Model
{
    use HasReference;

    public const REFERENCE_PREFIX = 'PAY';

    protected $fillable = [
        'payer_id', 'amount', 'currency', 'method', 'payer_phone', 'provider',
        'provider_transaction_id', 'checkout_url', 'provider_fee', 'status', 'paid_at', 'provider_payload',
        'refund_reason', 'refund_required_at', 'refunded_at',
    ];

    protected function casts(): array
    {
        return [
            'method' => PaymentMethod::class,
            'status' => PaymentStatus::class,
            'paid_at' => 'datetime',
            'refund_required_at' => 'datetime',
            'refunded_at' => 'datetime',
            'provider_payload' => 'array',
        ];
    }

    /** Booking, Order ou GroupBooking */
    /** Reçu PDF du paiement (numéro REC-AAAA-NNNNNN). */
    public function receipt(): MorphOne
    {
        return $this->morphOne(Document::class, 'documentable')->where('type', 'receipt');
    }

    public function payable(): MorphTo
    {
        return $this->morphTo();
    }

    public function payer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'payer_id');
    }

    public function payouts(): HasMany
    {
        return $this->hasMany(Payout::class);
    }
}
