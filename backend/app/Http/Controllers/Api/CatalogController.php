<?php

namespace App\Http\Controllers\Api;

use App\Enums\ReviewStatus;
use App\Http\Controllers\Controller;
use App\Models\City;
use App\Models\Partner;
use App\Services\Booking\AvailabilityService;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Consultation publique : villes, hôtels (recherche par ville et dates), restaurants et maquis.
 */
class CatalogController extends Controller
{
    public function cities(): JsonResponse
    {
        return response()->json(City::active()->orderBy('name')->get(['id', 'name', 'slug']));
    }

    public function hotels(Request $request, AvailabilityService $availability): JsonResponse
    {
        $data = $request->validate([
            'city' => ['required', 'exists:cities,slug'],
            'check_in' => ['nullable', 'date', 'after_or_equal:today'],
            'check_out' => ['nullable', 'date', 'after:check_in'],
            'amenities' => ['nullable', 'array'],
        ]);

        $hotels = Partner::active()->hotels()
            ->whereRelation('city', 'slug', $data['city'])
            ->when($data['amenities'] ?? null, fn ($q, $codes) => collect($codes)->each(
                fn ($code) => $q->whereRelation('amenities', 'code', $code)
            ))
            ->with(['amenities', 'photos', 'roomTypes' => fn ($q) => $q->where('is_active', true)])
            ->orderByDesc('rating_avg')
            ->get();

        if (isset($data['check_in'], $data['check_out'])) {
            [$in, $out] = [CarbonImmutable::parse($data['check_in']), CarbonImmutable::parse($data['check_out'])];
            $hotels->each(fn (Partner $h) => $h->roomTypes->each(
                fn ($room) => $room->setAttribute('available_rooms', $availability->availableRooms($room, $in, $out))
            ));
            $hotels = $hotels->filter(fn (Partner $h) => $h->roomTypes->sum('available_rooms') > 0)->values();
        }

        $hotels->each(fn (Partner $h) => $h->setAttribute('price_from', $h->roomTypes->min('price_per_night')));

        return response()->json($hotels);
    }

    public function eateries(Request $request): JsonResponse
    {
        $data = $request->validate(['city' => ['required', 'exists:cities,slug']]);

        return response()->json(
            Partner::active()->eateries()
                ->whereRelation('city', 'slug', $data['city'])
                ->with('photos')
                ->orderByDesc('rating_avg')
                ->get()
        );
    }

    public function show(Partner $partner): JsonResponse
    {
        abort_unless($partner->status === \App\Enums\PartnerStatus::Active, 404);

        return response()->json($partner->load([
            'amenities', 'photos', 'city',
            'roomTypes' => fn ($q) => $q->where('is_active', true)->with('photos'),
            'menuCategories.items' => fn ($q) => $q->where('is_available', true)->with('photos'),
            'reviews' => fn ($q) => $q->where('status', ReviewStatus::Published)->with('user:id,name')->latest()->limit(20),
        ]));
    }
}
