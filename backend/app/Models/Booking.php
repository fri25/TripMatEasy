<?php

namespace App\Models;

use App\Enums\BookingStatus;
use App\Models\Concerns\HasReference;
use App\Models\Concerns\Payable;
use App\Services\Booking\AvailabilityService;
use App\Services\Payments\PayoutRelease;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphOne;
use Illuminate\Support\Facades\Log;

/**
 * Réservation d'hôtel, individuelle (agent) ou issue d'une mission de groupe.
 */
class Booking extends Model
{
    use HasReference, Payable;

    public const REFERENCE_PREFIX = 'RES';

    protected $fillable = [
        'user_id', 'group_booking_id', 'partner_id', 'room_type_id', 'check_in', 'check_out',
        'nights', 'rooms', 'unit_price', 'total_amount', 'guest_name', 'guest_phone', 'status', 'expires_at',
        'confirmed_at', 'cancelled_at', 'cancellation_reason',
        'checked_in_at', 'checked_in_by', 'disputed_at', 'dispute_reason', 'dispute_resolution',
    ];

    protected function casts(): array
    {
        return [
            'status' => BookingStatus::class,
            'check_in' => 'date',
            'check_out' => 'date',
            'confirmed_at' => 'datetime',
            'expires_at' => 'datetime',
            'checked_in_at' => 'datetime',
            'disputed_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    /** Statuts qui annulent les reversements encore programmés (avant l'arrivée ou le départ). */
    public const CANCELS_PAYOUT = [BookingStatus::Cancelled, BookingStatus::Refunded, BookingStatus::ToRefund];

    protected static function booted(): void
    {
        // Couvre tous les chemins (admin, litige, paiement tardif…) qui passent par le modèle.
        static::updated(function (Booking $booking) {
            if ($booking->wasChanged('status') && in_array($booking->status, self::CANCELS_PAYOUT, true)) {
                app(PayoutRelease::class)->cancelFor($booking, "Réservation {$booking->reference} : {$booking->status->label()}");
            }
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

    public function roomType(): BelongsTo
    {
        return $this->belongsTo(RoomType::class);
    }

    public function groupBooking(): BelongsTo
    {
        return $this->belongsTo(GroupBooking::class);
    }

    public function review(): MorphOne
    {
        return $this->morphOne(Review::class, 'reviewable');
    }

    /** Durée du blocage de la chambre pendant le paiement, en minutes (réglage admin). */
    public static function holdMinutes(): int
    {
        return (int) Setting::get('booking_hold_minutes', config('platform.bookings.payment_hold_minutes'));
    }

    /**
     * Réservations qui occupent une chambre : payées, confirmées, ou en attente de paiement
     * dont le délai n'est pas dépassé. Les réservations de mission de groupe en attente
     * bloquent sans délai (la structure paie sur devis).
     */
    public function scopeHoldingRooms(Builder $query): Builder
    {
        return $query->where(fn (Builder $q) => $q
            ->whereIn('status', [BookingStatus::Paid, BookingStatus::Confirmed])
            ->orWhere(fn (Builder $q) => $q
                ->where('status', BookingStatus::PendingPayment)
                ->where(fn (Builder $q) => $q->whereNotNull('group_booking_id')->orWhere('expires_at', '>', now()))));
    }

    public function isHoldExpired(): bool
    {
        return $this->status === BookingStatus::PendingPayment
            && $this->group_booking_id === null
            && $this->expires_at !== null
            && $this->expires_at->isPast();
    }

    /**
     * Paiement confirmé par l'agrégateur. Appelé dans la transaction de PaymentService,
     * paiement verrouillé.
     *
     * - en attente, délai non dépassé → payée ;
     * - paiement tardif (délai dépassé ou réservation expirée) → payée si la chambre est
     *   encore libre (vérifié sous verrou du type de chambre), sinon « à rembourser » ;
     * - déjà payée, annulée pour un autre motif… → refusé (double paiement à rembourser).
     *
     * @return string|null null si le paiement est accepté, sinon le motif du remboursement
     */
    public function markAsPaid(Payment $payment): ?string
    {
        $booking = static::lockForUpdate()->findOrFail($this->id);

        if ($booking->status === BookingStatus::PendingPayment && ! $booking->isHoldExpired()) {
            $booking->update(['status' => BookingStatus::Paid]);

            return null;
        }

        $expired = $booking->isHoldExpired()
            || ($booking->status === BookingStatus::Cancelled && in_array($booking->cancellation_reason, [self::EXPIRY_REASON, 'Paiement non reçu'], true));
        if (! $expired) {
            return "Réservation {$booking->reference} déjà « {$booking->status->label()} » : paiement en double.";
        }

        // Paiement tardif : la chambre est-elle encore libre ? (verrou comme à la réservation)
        $roomType = RoomType::lockForUpdate()->findOrFail($booking->room_type_id);
        $free = app(AvailabilityService::class)->availableRooms($roomType, $booking->check_in->toImmutable(), $booking->check_out->toImmutable());

        if ($free >= $booking->rooms) {
            $booking->update(['status' => BookingStatus::Paid, 'cancelled_at' => null, 'cancellation_reason' => null]);
            Log::info("Paiement tardif accepté pour {$booking->reference} : chambre encore libre.");

            return null;
        }

        $booking->update([
            'status' => BookingStatus::ToRefund,
            'cancelled_at' => $booking->cancelled_at ?? now(),
            'cancellation_reason' => 'Paiement reçu après expiration, plus de chambre libre',
        ]);

        return "Paiement de la réservation {$booking->reference} reçu après expiration du délai : plus de chambre libre.";
    }

    /** Motif d'annulation automatique d'une réservation non payée à temps. */
    public const EXPIRY_REASON = 'Délai de paiement dépassé';

    public function payoutShares(): array
    {
        return [['partner' => $this->partner, 'amount' => (int) $this->total_amount, 'source' => $this]];
    }
}
