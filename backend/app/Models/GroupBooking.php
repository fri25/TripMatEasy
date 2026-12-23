<?php

namespace App\Models;

use App\Enums\BookingStatus;
use App\Enums\GroupBookingStatus;
use App\Enums\OrderStatus;
use App\Models\Concerns\HasReference;
use App\Models\Concerns\Payable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;

/**
 * Mission de groupe d'une structure : un paiement unique, réparti ensuite
 * entre les hôtels et restaurants concernés (CDC 4.2 et 5).
 */
class GroupBooking extends Model
{
    use HasReference, Payable;

    public const REFERENCE_PREFIX = 'MIS';

    protected $fillable = [
        'structure_id', 'manager_id', 'city_id', 'title', 'start_date', 'end_date',
        'agents_count', 'rooms_count', 'meal_plans', 'total_amount', 'status', 'allocated_at',
    ];

    protected function casts(): array
    {
        return [
            'status' => GroupBookingStatus::class,
            'start_date' => 'date',
            'end_date' => 'date',
            'meal_plans' => 'array',
            'allocated_at' => 'datetime',
        ];
    }

    public function structure(): BelongsTo
    {
        return $this->belongsTo(Structure::class);
    }

    public function manager(): BelongsTo
    {
        return $this->belongsTo(User::class, 'manager_id');
    }

    public function city(): BelongsTo
    {
        return $this->belongsTo(City::class);
    }

    public function members(): HasMany
    {
        return $this->hasMany(GroupBookingMember::class);
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function documents(): MorphMany
    {
        return $this->morphMany(Document::class, 'documentable');
    }

    public function markAsPaid(Payment $payment): ?string
    {
        $mission = static::lockForUpdate()->findOrFail($this->id);
        if ($mission->status === GroupBookingStatus::Paid) {
            return "Mission {$mission->reference} déjà payée : paiement en double.";
        }

        $this->update(['status' => GroupBookingStatus::Paid]);
        $this->bookings()->update(['status' => BookingStatus::Paid]);
        $this->orders()->update(['status' => OrderStatus::Received, 'status_changed_at' => now()]);

        return null;
    }

    public function payoutShares(): array
    {
        $shares = [];
        foreach ($this->bookings()->with('partner')->get() as $booking) {
            $shares[] = ['partner' => $booking->partner, 'amount' => (int) $booking->total_amount, 'source' => $booking];
        }
        foreach ($this->orders()->with('partner')->get() as $order) {
            $shares[] = ['partner' => $order->partner, 'amount' => (int) $order->total_amount, 'source' => $order];
        }

        return $shares;
    }
}
