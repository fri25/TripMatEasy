<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\CityGuideController;
use App\Http\Controllers\Controller;
use App\Models\City;
use App\Models\Landmark;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

/** Lieux de référence d'une ville (plage, centre historique…) pour les pages d'évènement. */
class LandmarkController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        return response()->json(
            Landmark::with('city:id,name,slug')
                ->when($request->query('city'), fn ($q, $slug) => $q->whereRelation('city', 'slug', $slug))
                ->orderBy('city_id')->orderBy('position')->orderBy('id')->get()
        );
    }

    public function store(Request $request): JsonResponse
    {
        $landmark = Landmark::create($this->validated($request));
        $this->forgetGuide($landmark);

        return response()->json($landmark->load('city:id,name,slug'), 201);
    }

    public function update(Request $request, Landmark $landmark): JsonResponse
    {
        $old = $landmark->city_id;
        $landmark->update($this->validated($request));
        $this->forgetGuide($landmark, $old);

        return response()->json($landmark->load('city:id,name,slug'));
    }

    public function destroy(Landmark $landmark): JsonResponse
    {
        $landmark->delete();
        $this->forgetGuide($landmark);

        return response()->json(null, 204);
    }

    private function validated(Request $request): array
    {
        return $request->validate([
            'city_id' => ['required', 'exists:cities,id'],
            'name' => ['required', 'string', 'max:120'],
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'position' => ['nullable', 'integer', 'min:0', 'max:100'],
        ]);
    }

    /** La page publique se met à jour tout de suite. */
    private function forgetGuide(Landmark $landmark, ?int $oldCityId = null): void
    {
        foreach (array_filter([$landmark->city_id, $oldCityId]) as $cityId) {
            if ($slug = City::whereKey($cityId)->value('slug')) {
                Cache::forget(CityGuideController::cacheKey($slug));
            }
        }
    }
}
