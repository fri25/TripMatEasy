<?php

namespace App\Models;

use App\Enums\FulfillmentMode;
use App\Enums\OrderPaymentMode;
use App\Enums\OrderStatus;
use App\Models\Concerns\HasReference;
use App\Models\Concerns\Payable;
use App\Services\Payments\PayoutRelease;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphOne;

/**
 * Commande de repas : à emporter (Vodun Days) ou livrée à l'hôtel.
 * À emporter : en attente de paiement → payée (ou à payer sur place) → en préparation → prête
 * → récupérée, avec un numéro de retrait court (A-042) unique par vendeur et par jour.
 * Annulable par le client avant « en préparation ». Création et annulation : OrderService.
 */
class Order extends Model
{
    use HasReference, Payable;

    public const REFERENCE_PREFIX = 'CMD';

    protected $fillable = [
        'user_id', 'group_booking_id', 'partner_id', 'fulfillment', 'payment_mode', 'delivery_booking_id',
        'delivery_address', 'scheduled_for', 'subtotal', 'delivery_fee', 'service_fee', 'total_amount', 'note', 'status',
        'status_changed_at', 'expires_at', 'ready_at', 'picked_up_at', 'cancelled_at', 'cancellation_reason',
    ];

    /** Motif d'annulation d'une commande non payée dans le délai. */
    public const EXPIRY_REASON = 'Délai de paiement dépassé';

    protected $appends = ['status_label'];

    protected function casts(): array
    {
        return [
            'status' => OrderStatus::class,
            'fulfillment' => FulfillmentMode::class,
            'payment_mode' => OrderPaymentMode::class,
            'pickup_day' => 'date:Y-m-d',
            'scheduled_for' => 'datetime',
            'status_changed_at' => 'datetime',
            'expires_at' => 'datetime',
            'ready_at' => 'datetime',
            'picked_up_at' => 'datetime',
            'cancelled_at' => 'datetime',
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

    /** Libellé affiché : « Livrée » pour une livraison, « Récupérée » pour un retrait. */
    public function getStatusLabelAttribute(): string
    {
        return $this->status === OrderStatus::Delivered && $this->fulfillment === FulfillmentMode::Delivery
            ? 'Livrée'
            : $this->status->label();
    }

    /** Commande à payer en ligne dont le délai est dépassé (même si la tâche planifiée n'est pas encore passée). */
    public function isPaymentExpired(): bool
    {
        return $this->status === OrderStatus::PendingPayment && $this->expires_at !== null && $this->expires_at->isPast();
    }

    /**
     * Paiement confirmé par l'agrégateur. Accepté seulement si la commande attend encore son
     * paiement dans le délai. Sinon (annulée, expirée, payée sur place, déjà payée) : jamais
     * confirmée, le paiement passe « à rembourser » et l'admin est alerté (PaymentService).
     */
    public function markAsPaid(Payment $payment): ?string
    {
        $order = static::lockForUpdate()->findOrFail($this->id);

        if ($order->isPaymentExpired()) {
            $order->update(['status' => OrderStatus::Cancelled, 'status_changed_at' => now(), 'cancelled_at' => now(), 'cancellation_reason' => self::EXPIRY_REASON]);

            return "Commande {$order->reference} expirée (paiement reçu après le délai).";
        }
        if ($order->status !== OrderStatus::PendingPayment) {
            return "Commande {$order->reference} déjà « {$order->status->label()} » (annulée, expirée ou paiement en double).";
        }
        $order->update(['status' => OrderStatus::Received, 'status_changed_at' => now()]);

        return null;
    }

    /** Part du vendeur : les plats (et la livraison), jamais les frais de service. */
    public function payoutShares(): array
    {
        return [['partner' => $this->partner, 'amount' => (int) $this->subtotal + (int) $this->delivery_fee, 'source' => $this]];
    }
}
