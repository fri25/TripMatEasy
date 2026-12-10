<?php

namespace App\Models;

use App\Enums\BookingStatus;
use App\Models\Concerns\HasReference;
use App\Models\Concerns\Payable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphOne;

/**
 * Réservation d'hôtel, individuelle (agent) ou issue d'une mission de groupe.
 */
class Booking extends Model
{
    use HasReference, Payable;

    public const REFERENCE_PREFIX = 'RES';

    protected $fillable = [
        'user_id', 'group_booking_id', 'partner_id', 'room_type_id', 'check_in', 'check_out',
        'nights', 'rooms', 'unit_price', 'total_amount', 'guest_name', 'guest_phone', 'status',
        'confirmed_at', 'cancelled_at', 'cancellation_reason',
    ];

    protected function casts(): array
    {
        return [
            'status' => BookingStatus::class,
            'check_in' => 'date',
            'check_out' => 'date',
            'confirmed_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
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

    public function markAsPaid(): void
    {
        $this->update(['status' => BookingStatus::Paid]);
    }

    public function payoutShares(): array
    {
        return [['partner' => $this->partner, 'amount' => (int) $this->total_amount, 'source' => $this]];
    }
}
