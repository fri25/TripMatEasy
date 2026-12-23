<?php

namespace App\Http\Controllers\Api;

use App\Enums\PartnerType;
use App\Http\Controllers\Controller;
use App\Models\City;
use App\Models\Landmark;
use App\Models\MenuItem;
use App\Models\Partner;
use App\Support\Geo;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\Rule;

/**
 * Recherche « autour de moi » (Vodun Days) : vendeurs de repas triés par distance.
 *
 * 1. Filtre SQL sur un rectangle autour du client (index partners_position_index) : seuls
 *    les vendeurs proches sont lus, même avec beaucoup de fiches.
 * 2. Distance exacte par Haversine (App\Support\Geo), puis tri et rayon.
 *
 * Exclus : vendeurs non actifs (prospects, en attente, suspendus), sans position, sans aucun
 * plat disponible, et fermés (sauf ouvert=0, pour voir aussi les fermés). Réponse mise en cache 30 s par zone d'environ 100 m.
 */
class NearbyController extends Controller
{
    private const METERS_PER_DEGREE = 111_320;

    public function index(Request $request): JsonResponse
    {
        $q = $request->validate([
            'lat' => ['required', 'numeric', 'between:-90,90'],
            'lng' => ['required', 'numeric', 'between:-180,180'],
            'rayon' => ['nullable', 'integer', 'between:100,10000'],
            'type' => ['nullable', Rule::in([PartnerType::Restaurant->value, PartnerType::Maquis->value, PartnerType::Stand->value])],
            'plat' => ['nullable', 'string', 'max:60'],
            'prix_max' => ['nullable', 'integer', 'min:1'],
            'ouvert' => ['nullable', 'boolean'],
        ]);
        $lat = round((float) $q['lat'], 3); // ~100 m : clé de cache partagée par les voisins
        $lng = round((float) $q['lng'], 3);
        $radius = (int) ($q['rayon'] ?? 3000);
        $filters = array_filter(['fermes' => ! $request->boolean('ouvert', true), 'type' => $q['type'] ?? null, 'plat' => mb_strtolower(trim($q['plat'] ?? '')) ?: null, 'prix_max' => $q['prix_max'] ?? null]);

        $key = 'nearby:'.md5(json_encode([$lat, $lng, $radius, $filters]));
        $results = Cache::remember($key, 30, fn () => $this->search($lat, $lng, $radius, $filters));

        return response()->json([
            'center' => ['lat' => $lat, 'lng' => $lng],
            'radius' => $radius,
            'partners' => $results,
        ])->header('Cache-Control', 'public, max-age=30');
    }

    /** Zones à choisir si le client refuse la géolocalisation : les lieux de référence de la ville. */
    public function zones(string $city): JsonResponse
    {
        $city = City::where('slug', $city)->where('is_active', true)->firstOrFail();

        return response()->json(
            Landmark::where('city_id', $city->id)->orderBy('position')->orderBy('id')->get(['id', 'name', 'latitude', 'longitude'])
        )->header('Cache-Control', 'public, max-age=300');
    }

    /**
     * Uniquement des tableaux : le cache refuse de reconstruire des objets.
     *
     * @param  array{fermes?: bool, type?: string, plat?: string, prix_max?: int}  $filters
     * @return list<array<string, mixed>>
     */
    public function search(float $lat, float $lng, int $radius, array $filters = []): array
    {
        $dLat = $radius / self::METERS_PER_DEGREE;
        $dLng = $radius / (self::METERS_PER_DEGREE * max(0.01, cos(deg2rad($lat))));

        $itemFilter = function ($query) use ($filters) {
            $query->where('is_available', true);
            if (isset($filters['prix_max'])) {
                $query->where('price', '<=', $filters['prix_max']);
            }
            if (isset($filters['plat'])) {
                $query->whereRaw('LOWER(name) LIKE ?', ['%'.addcslashes($filters['plat'], '%_\\').'%']);
            }
        };

        return Partner::active()->eateries()
            ->when(empty($filters['fermes']), fn ($query) => $query->where('is_open', true))
            ->whereBetween('latitude', [$lat - $dLat, $lat + $dLat])
            ->whereBetween('longitude', [$lng - $dLng, $lng + $dLng])
            ->when(isset($filters['type']), fn ($query) => $query->where('type', $filters['type']))
            ->whereHas('menuItems', $itemFilter)
            ->with(['photos' => fn ($query) => $query->limit(1), 'menuItems' => $itemFilter])
            ->get()
            ->map(function (Partner $p) use ($lat, $lng) {
                $walk = Geo::walk($lat, $lng, (float) $p->latitude, (float) $p->longitude);
                $items = $p->menuItems->sortBy('price');

                return [
                    'id' => $p->id,
                    'name' => $p->name,
                    'slug' => $p->slug,
                    'type' => $p->type->value,
                    'type_label' => $p->type->label(),
                    'district' => $p->district,
                    'is_open' => $p->is_open,
                    'latitude' => (float) $p->latitude,
                    'longitude' => (float) $p->longitude,
                    'distance_m' => $walk['meters'],
                    'walk_meters' => $walk['walk_meters'],
                    'walk_minutes' => $walk['walk_minutes'],
                    'price_from' => $items->first()?->price,
                    'dishes' => $items->take(3)->map(fn (MenuItem $i) => ['name' => $i->name, 'price' => $i->price])->values()->all(),
                    'photo' => $p->photos->first()?->path,
                    'rating_avg' => (float) $p->rating_avg,
                ];
            })
            ->filter(fn (array $p) => $p['distance_m'] <= $radius)
            ->sortBy([['distance_m', 'asc'], ['name', 'asc']])
            ->values()
            ->all();
    }
}
