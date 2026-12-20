<?php

namespace App\Http\Controllers\Api;

use App\Enums\PartnerType;
use App\Http\Controllers\Controller;
use App\Models\City;
use App\Models\Landmark;
use App\Models\Partner;
use App\Support\Geo;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;

/**
 * Guide d'une ville pour un évènement (page publique /vodun-days) : établissements actifs
 * et distance à pied jusqu'aux lieux de référence. Réponse légère (ni photos ni menus) et
 * mise en cache 5 minutes : la page doit tenir sur un réseau 3G saturé.
 */
class CityGuideController extends Controller
{
    public const CACHE_SECONDS = 300;

    public static function cacheKey(string $citySlug): string
    {
        return "city-guide:{$citySlug}";
    }

    public function show(string $city): JsonResponse
    {
        $guide = Cache::remember(self::cacheKey($city), self::CACHE_SECONDS, fn () => $this->build($city));
        abort_if($guide === null, 404, 'Ville inconnue.');

        return response()->json($guide)->header('Cache-Control', 'public, max-age=300');
    }

    /**
     * Uniquement des tableaux et des valeurs simples : le cache refuse de reconstruire des
     * objets (cache.serializable_classes = false), une Collection reviendrait inutilisable.
     */
    private function build(string $slug): ?array
    {
        $city = City::where('slug', $slug)->where('is_active', true)->first();
        if (! $city) {
            return null;
        }

        $landmarks = Landmark::where('city_id', $city->id)->orderBy('position')->orderBy('id')->get();

        $partners = Partner::active()->where('city_id', $city->id)
            ->with(['roomTypes' => fn ($q) => $q->where('is_active', true)])
            ->get()
            ->map(function (Partner $p) use ($landmarks) {
                $located = $p->latitude !== null && $p->longitude !== null;
                $distances = $located
                    ? $landmarks->map(fn (Landmark $l) => ['landmark_id' => $l->id]
                        + Geo::walk((float) $p->latitude, (float) $p->longitude, $l->latitude, $l->longitude))->values()->all()
                    : [];

                return [
                    'id' => $p->id,
                    'name' => $p->name,
                    'slug' => $p->slug,
                    'type' => $p->type->value,
                    'category' => $p->type === PartnerType::Hotel ? 'hebergement' : 'restauration',
                    'district' => $p->district,
                    'address' => $p->address,
                    'phone' => $p->phone ?: null,
                    'whatsapp' => $p->whatsapp,
                    'price_from' => $p->type === PartnerType::Hotel ? $p->roomTypes->min('price_per_night') : null,
                    'rating_avg' => (float) $p->rating_avg,
                    'located' => $located,
                    'distances' => $distances,
                    'nearest_walk_minutes' => $distances ? min(array_column($distances, 'walk_minutes')) : null,
                ];
            })
            // Les plus proches d'un lieu du festival d'abord, puis ceux sans position
            ->sortBy(fn ($p) => [$p['nearest_walk_minutes'] === null ? 1 : 0, $p['nearest_walk_minutes'] ?? 0, $p['name']])
            ->values()
            ->all();

        return [
            'city' => ['name' => $city->name, 'slug' => $city->slug],
            'landmarks' => $landmarks->map->only('id', 'name', 'latitude', 'longitude')->values()->all(),
            'partners' => $partners,
            'walk' => ['detour_factor' => Geo::DETOUR_FACTOR, 'meters_per_minute' => Geo::WALK_METERS_PER_MINUTE],
            'generated_at' => now()->toIso8601String(),
        ];
    }
}
