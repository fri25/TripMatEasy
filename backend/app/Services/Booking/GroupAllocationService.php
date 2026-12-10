<?php

namespace App\Services\Booking;

use App\Enums\BookingStatus;
use App\Enums\FulfillmentMode;
use App\Enums\GroupBookingStatus;
use App\Enums\OrderStatus;
use App\Models\Booking;
use App\Models\GroupBooking;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\Partner;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Répartition d'une mission de groupe dans un ou plusieurs hôtels (CDC 4.2.3).
 * propose() calcule une proposition, allocate() la fige en réservations après validation
 * par le gestionnaire.
 */
class GroupAllocationService
{
    public function __construct(private readonly AvailabilityService $availability) {}

    /**
     * Remplit d'abord les hôtels les mieux notés, chambre la moins chère d'abord.
     *
     * @return list<array{partner_id:int, partner:string, room_type_id:int, room_type:string, rooms:int, amount:int}>
     */
    public function propose(GroupBooking $mission): array
    {
        [$in, $out] = [CarbonImmutable::parse($mission->start_date), CarbonImmutable::parse($mission->end_date)];
        $needed = $mission->rooms_count;
        $plan = [];

        $hotels = Partner::active()->hotels()->where('city_id', $mission->city_id)
            ->with(['roomTypes' => fn ($q) => $q->where('is_active', true)->orderBy('price_per_night')])
            ->orderByDesc('rating_avg')->get();

        foreach ($hotels as $hotel) {
            foreach ($hotel->roomTypes as $room) {
                if ($needed <= 0) {
                    break 2;
                }
                $take = min($needed, $this->availability->availableRooms($room, $in, $out));
                if ($take > 0) {
                    $plan[] = [
                        'partner_id' => $hotel->id, 'partner' => $hotel->name,
                        'room_type_id' => $room->id, 'room_type' => $room->name,
                        'rooms' => $take, 'amount' => $this->availability->price($room, $in, $out, $take),
                    ];
                    $needed -= $take;
                }
            }
        }

        if ($needed > 0) {
            throw ValidationException::withMessages(['rooms_count' => "Il manque {$needed} chambre(s) disponibles à ces dates."]);
        }

        return $plan;
    }

    /**
     * @param  list<array{room_type_id:int, rooms:int}>  $plan  proposition validée
     * @param  array<int,int>  $memberRoomTypes  member_id => room_type_id (attribution nominative)
     */
    public function allocate(GroupBooking $mission, array $plan, array $memberRoomTypes = []): GroupBooking
    {
        return DB::transaction(function () use ($mission, $plan, $memberRoomTypes) {
            $mission->bookings()->delete();
            $mission->orders()->delete();
            [$in, $out] = [CarbonImmutable::parse($mission->start_date), CarbonImmutable::parse($mission->end_date)];
            $nights = (int) $in->diffInDays($out);
            $total = 0;

            foreach ($plan as $line) {
                $room = \App\Models\RoomType::lockForUpdate()->findOrFail($line['room_type_id']);
                if ($this->availability->availableRooms($room, $in, $out) < $line['rooms']) {
                    throw ValidationException::withMessages(['plan' => "{$room->name} n'a plus assez de chambres."]);
                }
                // Une réservation par chambre, pour pouvoir y rattacher un agent
                for ($i = 0; $i < $line['rooms']; $i++) {
                    $amount = $this->availability->price($room, $in, $out);
                    Booking::create([
                        'group_booking_id' => $mission->id, 'partner_id' => $room->partner_id, 'room_type_id' => $room->id,
                        'check_in' => $in, 'check_out' => $out, 'nights' => $nights, 'rooms' => 1,
                        'unit_price' => intdiv($amount, max(1, $nights)), 'total_amount' => $amount,
                        'status' => BookingStatus::PendingPayment,
                    ]);
                    $total += $amount;
                }
            }

            $this->assignMembers($mission, $memberRoomTypes);
            $total += $this->createMealOrders($mission, $nights);

            $mission->update(['status' => GroupBookingStatus::Allocated, 'allocated_at' => now(), 'total_amount' => $total]);

            return $mission->fresh(['bookings.partner', 'members.booking', 'orders.items']);
        });
    }

    private function assignMembers(GroupBooking $mission, array $memberRoomTypes): void
    {
        $free = $mission->bookings()->get()->groupBy('room_type_id');
        foreach ($mission->members as $member) {
            $pool = $free->get($memberRoomTypes[$member->id] ?? null) ?? $free->first(fn ($c) => $c->isNotEmpty());
            $booking = $pool?->shift();
            if ($booking) {
                $booking->update(['guest_name' => $member->name, 'guest_phone' => $member->phone]);
                $member->update(['booking_id' => $booking->id]);
            }
        }
    }

    /** Pension de groupe : une commande par hôtel et par repas, quantité = agents (CDC 4.2.4). */
    private function createMealOrders(GroupBooking $mission, int $nights): int
    {
        $total = 0;
        foreach ($mission->meal_plans ?? [] as $plan) {
            foreach ($mission->bookings()->get()->groupBy('partner_id') as $partnerId => $bookings) {
                $item = MenuItem::where('partner_id', $partnerId)->where('meal_plan', $plan)->where('is_available', true)->orderBy('price')->first();
                if (! $item) {
                    continue; // l'hôtel ne propose pas ce repas : à commander ailleurs
                }
                $qty = $bookings->count() * $nights;
                $order = Order::create([
                    'group_booking_id' => $mission->id, 'partner_id' => $partnerId,
                    'fulfillment' => FulfillmentMode::Delivery, 'subtotal' => $item->price * $qty,
                    'total_amount' => $item->price * $qty, 'note' => "Pension groupe : {$item->meal_plan->label()}",
                    'status' => OrderStatus::PendingPayment,
                ]);
                $order->items()->create(['menu_item_id' => $item->id, 'name' => $item->name, 'unit_price' => $item->price, 'quantity' => $qty, 'total' => $item->price * $qty]);
                $total += $item->price * $qty;
            }
        }

        return $total;
    }
}
