<?php

namespace Tests\Feature;

use App\Enums\PartnerStatus;
use App\Enums\PartnerType;
use App\Enums\PaymentMethod;
use App\Models\City;
use App\Models\Landmark;
use App\Models\Partner;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * Recherche « autour de moi » : tri par distance, vendeurs fermés, prospects et épuisés exclus.
 */
class NearbySearchTest extends TestCase
{
    use RefreshDatabase;

    // Ouidah centre (arrondi à 3 décimales, comme la clé de cache)
    private const LAT = 6.362;

    private const LNG = 2.085;

    private City $city;

    protected function setUp(): void
    {
        parent::setUp();
        $this->city = City::create(['name' => 'Ouidah', 'slug' => 'ouidah', 'is_active' => true]);
    }

    public function test_results_are_sorted_by_distance_with_walking_time(): void
    {
        $this->vendor('Loin', 0.0090);   // ~1 km au nord
        $this->vendor('Proche', 0.0018); // ~200 m
        $this->vendor('Moyen', 0.0045);  // ~500 m

        $res = $this->getJson('/api/v1/nearby?lat='.self::LAT.'&lng='.self::LNG)->assertOk();

        $this->assertSame(['Proche', 'Moyen', 'Loin'], array_column($res->json('partners'), 'name'));
        $first = $res->json('partners.0');
        $this->assertEqualsWithDelta(200, $first['distance_m'], 15);
        $this->assertSame(4, $first['walk_minutes']); // 200 m × 1,25 / 75 m/min, arrondi au-dessus
        $this->assertSame(1000, $first['price_from']);
    }

    public function test_closed_prospect_suspended_sold_out_and_far_vendors_are_excluded(): void
    {
        $this->vendor('Ouvert', 0.001);
        $this->vendor('Fermé', 0.001, ['is_open' => false]);
        $this->vendor('Prospect', 0.001, status: PartnerStatus::Pending);
        $this->vendor('Suspendu', 0.001, status: PartnerStatus::Suspended);
        $this->vendor('Épuisé', 0.001, available: false);
        $this->vendor('Hors rayon', 0.05); // ~5,5 km
        $this->vendor('Hôtel', 0.001, ['type' => PartnerType::Hotel]);

        $names = array_column($this->getJson('/api/v1/nearby?lat='.self::LAT.'&lng='.self::LNG)->json('partners'), 'name');

        $this->assertSame(['Ouvert'], $names);

        // « Ouvert maintenant » décoché : les fermés apparaissent, jamais les prospects
        $all = $this->getJson('/api/v1/nearby?ouvert=0&lat='.self::LAT.'&lng='.self::LNG)->json('partners');
        $this->assertEqualsCanonicalizing(['Ouvert', 'Fermé'], array_column($all, 'name'));
    }

    public function test_filters_on_type_dish_and_max_price(): void
    {
        $this->vendor('Maquis poisson', 0.001, ['type' => PartnerType::Maquis], dish: 'Poisson braisé', price: 2500);
        $this->vendor('Stand akassa', 0.002, ['type' => PartnerType::Stand], dish: 'Akassa sauce', price: 500);

        $url = '/api/v1/nearby?lat='.self::LAT.'&lng='.self::LNG;
        $this->assertSame(['Stand akassa'], array_column($this->getJson("$url&type=stand")->json('partners'), 'name'));
        $this->assertSame(['Maquis poisson'], array_column($this->getJson("$url&plat=poisson")->json('partners'), 'name'));
        $this->assertSame(['Stand akassa'], array_column($this->getJson("$url&prix_max=1000")->json('partners'), 'name'));
    }

    public function test_zones_are_offered_when_geolocation_is_refused(): void
    {
        Landmark::create(['city_id' => $this->city->id, 'name' => 'Ouidah centre', 'latitude' => self::LAT, 'longitude' => self::LNG, 'position' => 1]);

        $this->getJson('/api/v1/cities/ouidah/zones')->assertOk()->assertJsonPath('0.name', 'Ouidah centre');
    }

    public function test_coordinates_are_required(): void
    {
        $this->getJson('/api/v1/nearby')->assertUnprocessable()->assertJsonValidationErrors(['lat', 'lng']);
    }

    private function vendor(string $name, float $north, array $attrs = [], PartnerStatus $status = PartnerStatus::Active,
        bool $available = true, string $dish = 'Riz sauce', int $price = 1000): Partner
    {
        $owner = User::create(['name' => "Gérant $name", 'phone' => '+2299'.random_int(1000000, 9999999)]);
        $partner = new Partner(array_merge([
            'city_id' => $this->city->id, 'type' => PartnerType::Maquis, 'name' => $name,
            'latitude' => self::LAT + $north, 'longitude' => self::LNG,
            'phone' => $owner->phone, 'payout_phone' => $owner->phone, 'payout_method' => PaymentMethod::MtnMomo,
        ], $attrs));
        $partner->owner_id = $owner->id;
        $partner->slug = Str::slug($name).'-'.Str::random(4);
        $partner->status = $status;
        $partner->save();
        $partner->menuItems()->create(['name' => $dish, 'price' => $price, 'is_available' => $available]);

        return $partner;
    }
}
