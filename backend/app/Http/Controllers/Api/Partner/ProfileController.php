<?php

namespace App\Http\Controllers\Api\Partner;

use App\Models\Partner;
use App\Models\MenuItem;
use App\Models\RoomAvailability;
use App\Models\RoomType;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Gestion de la fiche : infos, chambres, tarifs, calendrier, menus (CDC 4.3.2 et 4.3.3).
 */
class ProfileController extends PartnerController
{
    /** Établissements du propriétaire connecté (un hôtel et un maquis, par exemple). */
    public function establishments(Request $request): JsonResponse
    {
        return response()->json(
            $request->user()->partners()->with('city:id,name')->orderBy('name')
                ->get(['id', 'name', 'slug', 'type', 'status', 'city_id'])
        );
    }

    public function show(Request $request): JsonResponse
    {
        return response()->json($this->partner($request)->load('amenities', 'photos', 'roomTypes', 'menuCategories.items', 'menuItems')->makeVisible(Partner::PRIVATE_FIELDS));
    }

    public function update(Request $request): JsonResponse
    {
        $partner = $this->partner($request);
        $partner->update($request->validate([
            'description' => ['nullable', 'string', 'max:2000'],
            'phone' => ['sometimes', 'string'],
            'whatsapp' => ['nullable', 'string'],
            'opening_hours' => ['nullable', 'array'],
            'delivers_to_hotel' => ['boolean'],
            'delivery_fee' => ['integer', 'min:0'],
        ]));

        return response()->json($partner);
    }

    public function upsertRoomType(Request $request, ?RoomType $roomType = null): JsonResponse
    {
        $partner = $this->partner($request);
        abort_if($roomType && $roomType->partner_id !== $partner->id, 404);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:255'],
            'capacity' => ['integer', 'min:1', 'max:10'],
            'quantity' => ['required', 'integer', 'min:0'],
            'price_per_night' => ['required', 'integer', 'min:0'],
            'is_active' => ['boolean'],
        ]);

        $roomType ? $roomType->update($data) : $roomType = $partner->roomTypes()->create($data);

        return response()->json($roomType);
    }

    /** Calendrier en lecture : stock, chambres réservées et prix pour chaque nuit de la période. */
    public function availability(Request $request, RoomType $roomType): JsonResponse
    {
        abort_unless($roomType->partner_id === $this->partner($request)->id, 404);
        $from = \Carbon\CarbonImmutable::parse($request->query('from', today()->toDateString()));
        $to = \Carbon\CarbonImmutable::parse($request->query('to', $from->addDays(13)->toDateString()));
        abort_if($to->lt($from) || $from->diffInDays($to) > 92, 422, 'Période invalide (92 jours maximum).');

        $overrides = $roomType->availabilities()->whereBetween('date', [$from->toDateString(), $to->toDateString()])
            ->get()->keyBy(fn ($a) => $a->date->toDateString());
        $bookings = \App\Models\Booking::where('room_type_id', $roomType->id)
            ->whereIn('status', \App\Services\Booking\AvailabilityService::BLOCKING)
            ->where('check_in', '<=', $to->toDateString())->where('check_out', '>', $from->toDateString())
            ->get(['check_in', 'check_out', 'rooms']);

        $days = [];
        foreach (\Carbon\CarbonPeriod::create($from, $to) as $day) {
            $d = $day->toDateString();
            $override = $overrides->get($d);
            $days[] = [
                'date' => $d,
                'stock' => $override?->available ?? $roomType->quantity,
                'booked' => (int) $bookings->filter(fn ($b) => $b->check_in->toDateString() <= $d && $b->check_out->toDateString() > $d)->sum('rooms'),
                'price' => $override?->price_override ?? $roomType->price_per_night,
                'custom' => (bool) $override,
            ];
        }

        return response()->json(['room_type' => $roomType->only('id', 'name', 'quantity', 'price_per_night'), 'days' => $days]);
    }

    /** Calendrier : nombre de chambres ouvertes et prix spécifiques jour par jour. */
    public function setAvailability(Request $request, RoomType $roomType): JsonResponse
    {
        abort_unless($roomType->partner_id === $this->partner($request)->id, 404);
        $data = $request->validate([
            'days' => ['required', 'array', 'max:366'],
            'days.*.date' => ['required', 'date'],
            'days.*.available' => ['required', 'integer', 'min:0'],
            'days.*.price_override' => ['nullable', 'integer', 'min:0'],
        ]);

        RoomAvailability::upsert(
            collect($data['days'])->map(fn ($d) => ['room_type_id' => $roomType->id] + $d + ['price_override' => null])->all(),
            ['room_type_id', 'date'],
            ['available', 'price_override'],
        );

        return response()->json($roomType->availabilities()->orderBy('date')->get());
    }

    public function storeMenuCategory(Request $request): JsonResponse
    {
        $data = $request->validate(['name' => ['required', 'string', 'max:60']]);
        $partner = $this->partner($request);
        $category = $partner->menuCategories()->create($data + ['position' => $partner->menuCategories()->count() + 1]);

        return response()->json($category, 201);
    }

    public function upsertMenuItem(Request $request, ?MenuItem $menuItem = null): JsonResponse
    {
        $partner = $this->partner($request);
        abort_if($menuItem && $menuItem->partner_id !== $partner->id, 404);
        $data = $request->validate([
            'menu_category_id' => ['nullable', 'exists:menu_categories,id'],
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:255'],
            'price' => ['required', 'integer', 'min:0'],
            'meal_plan' => ['nullable', 'in:breakfast,lunch,dinner'],
            'is_available' => ['boolean'],
        ]);

        $menuItem ? $menuItem->update($data) : $menuItem = $partner->menuItems()->create($data);

        return response()->json($menuItem);
    }
}
