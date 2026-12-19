<?php

namespace App\Models;

use App\Enums\FulfillmentMode;
use App\Enums\OrderStatus;
use App\Models\Concerns\HasReference;
use App\Models\Concerns\Payable;
use App\Services\Payments\PayoutRelease;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphOne;

/**
 * Commande de repas : livrée à l'hôtel ou à emporter.
 * Suivi : reçue → en préparation → prête → livrée (CDC 4.1.5).
 */
class Order extends Model
{
    use HasReference, Payable;

    public const REFERENCE_PREFIX = 'CMD';

    protected $fillable = [
        'user_id', 'group_booking_id', 'partner_id', 'fulfillment', 'delivery_booking_id',
        'delivery_address', 'scheduled_for', 'subtotal', 'delivery_fee', 'total_amount', 'note', 'status',
        'status_changed_at',
    ];

    protected function casts(): array
    {
        return [
            'status' => OrderStatus::class,
            'fulfillment' => FulfillmentMode::class,
            'scheduled_for' => 'datetime',
            'status_changed_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::updated(function (Order $order) {
            if (! $order->wasChanged('status')) {
                return;
            }
            $release = app(PayoutRelease::class);
            match ($order->status) {
                // Repas livré ou servi : la part du partenaire part
                OrderStatus::Delivered => $release->releaseIfDue($order),
                OrderStatus::Cancelled, OrderStatus::Refunded => $release->cancelFor($order, "Commande {$order->reference} : {$order->status->value}"),
                default => null,
            };
        });
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function partner(): BelongsTo
    {
        return $this->belongsTo(Partner::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function deliveryBooking(): BelongsTo
    {
        return $this->belongsTo(Booking::class, 'delivery_booking_id');
    }

    public function review(): MorphOne
    {
        return $this->morphOne(Review::class, 'reviewable');
    }

    public function markAsPaid(Payment $payment): ?string
    {
        $order = static::lockForUpdate()->findOrFail($this->id);
        if ($order->status !== OrderStatus::PendingPayment) {
            return "Commande {$order->reference} déjà « {$order->status->value} » (annulée faute de paiement à temps, ou paiement en double).";
        }
        $order->update(['status' => OrderStatus::Received, 'status_changed_at' => now()]);

        return null;
    }

    public function payoutShares(): array
    {
        return [['partner' => $this->partner, 'amount' => (int) $this->total_amount, 'source' => $this]];
    }
}
