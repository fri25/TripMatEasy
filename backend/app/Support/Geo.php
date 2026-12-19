<?php

namespace App\Support;

/**
 * Distances à pied, sans service externe (réseau saturé pendant l'évènement).
 *
 * La formule de Haversine donne la distance à vol d'oiseau ; on la majore pour les détours
 * des rues (×1,25, ordre de grandeur courant en ville) et on compte 75 m par minute de marche
 * (4,5 km/h). C'est une estimation, présentée comme telle.
 */
final class Geo
{
    private const EARTH_RADIUS_M = 6_371_000;

    public const DETOUR_FACTOR = 1.25;

    public const WALK_METERS_PER_MINUTE = 75;

    /** Distance à vol d'oiseau, en mètres. */
    public static function haversine(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);
        $a = sin($dLat / 2) ** 2 + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;

        return 2 * self::EARTH_RADIUS_M * asin(min(1, sqrt($a)));
    }

    /** @return array{meters: int, walk_meters: int, walk_minutes: int} */
    public static function walk(float $lat1, float $lng1, float $lat2, float $lng2): array
    {
        $meters = self::haversine($lat1, $lng1, $lat2, $lng2);
        $walk = $meters * self::DETOUR_FACTOR;

        return [
            'meters' => (int) round($meters),
            'walk_meters' => (int) (round($walk / 50) * 50), // arrondi à 50 m : pas de fausse précision
            'walk_minutes' => max(1, (int) ceil($walk / self::WALK_METERS_PER_MINUTE)),
        ];
    }
}
