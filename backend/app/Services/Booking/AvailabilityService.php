<?php

namespace App\Services\Booking;

use App\Models\Booking;
use App\Models\RoomType;
use Carbon\CarbonImmutable;
use Carbon\CarbonPeriod;

/**
 * Disponibilité d'un type de chambre sur une période : stock (quantité ou surcharge du
 * calendrier partenaire) moins les réservations qui bloquent une chambre (Booking::holdingRooms :
 * payées, confirmées, ou en attente de paiement dont le délai n'est pas dépassé).
 *
 * Pour réserver, appeler sous verrou du type de chambre (RoomType::lockForUpdate) dans une
 * transaction : deux clients ne peuvent alors pas prendre la dernière chambre en même temps.
 */
class AvailabilityService
{
    public function availableRooms(RoomType $roomType, CarbonImmutable $checkIn, CarbonImmutable $checkOut): int
    {
        $overrides = $roomType->availabilities()
            ->whereBetween('date', [$checkIn->toDateString(), $checkOut->subDay()->toDateString()])
            ->pluck('available', 'date')
            ->mapWithKeys(fn ($v, $d) => [substr((string) $d, 0, 10) => $v]);

        $bookings = Booking::where('room_type_id', $roomType->id)
            ->holdingRooms()
            ->where('check_in', '<', $checkOut->toDateString())
            ->where('check_out', '>', $checkIn->toDateString())
            ->get(['check_in', 'check_out', 'rooms']);

        $min = PHP_INT_MAX;
        foreach (CarbonPeriod::create($checkIn, $checkOut->subDay()) as $night) {
            $day = $night->toDateString();
            $stock = $overrides[$day] ?? $roomType->quantity;
            $taken = $bookings
                ->filter(fn ($b) => $b->check_in->toDateString() <= $day && $b->check_out->toDateString() > $day)
                ->sum('rooms');
            $min = min($min, $stock - $taken);
        }

        return max(0, $min === PHP_INT_MAX ? 0 : $min);
    }

    /** Montant du séjour, en tenant compte des tarifs spécifiques du calendrier. */
    public function price(RoomType $roomType, CarbonImmutable $checkIn, CarbonImmutable $checkOut, int $rooms = 1): int
    {
        $overrides = $roomType->availabilities()
            ->whereBetween('date', [$checkIn->toDateString(), $checkOut->subDay()->toDateString()])
            ->whereNotNull('price_override')
            ->pluck('price_override', 'date')
            ->mapWithKeys(fn ($v, $d) => [substr((string) $d, 0, 10) => $v]);

        $total = 0;
        foreach (CarbonPeriod::create($checkIn, $checkOut->subDay()) as $night) {
            $total += $overrides[$night->toDateString()] ?? $roomType->price_per_night;
        }

        return $total * $rooms;
    }
}
