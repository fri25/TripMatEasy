<?php

namespace Tests\Feature;

use App\Enums\PartnerStatus;
use App\Enums\PartnerType;
use App\Enums\PaymentMethod;
use App\Enums\UserRole;
use App\Models\City;
use App\Models\Landmark;
use App\Models\Partner;
use App\Models\User;
use App\Support\Geo;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Tâche 6 : page « Vodun Days à Ouidah » : établissements et distance à pied jusqu'aux lieux
 * du festival (lieux modifiables par l'admin, formule de Haversine).
 */
class CityGuideTest extends TestCase
{
    use RefreshDatabase;

    private City $ouidah;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        $this->ouidah = City::create(['name' => 'Ouidah', 'slug' => 'ouidah', 'is_active' => true]);
        $this->owner = User::create(['phone' => '+2290197000001', 'name' => 'Gérant', 'role' => UserRole::Partner]);
    }

    public function test_haversine_distance_and_walking_estimate(): void
    {
        // 0,01° de latitude ≈ 1 112 m
        $this->assertEqualsWithDelta(1112, Geo::haversine(6.36, 2.08, 6.37, 2.08), 1);
        $this->assertSame(0.0, Geo::haversine(6.36, 2.08, 6.36, 2.08));

        $walk = Geo::walk(6.36, 2.08, 6.37, 2.08);
        $this->assertSame(1112, $walk['meters']);
        $this->assertSame(1400, $walk['walk_meters']); // ×1,25 arrondi à 50 m
        $this->assertSame(19, $walk['walk_minutes']); // 1 390 m à 75 m/min
        $this->assertSame(1, Geo::walk(6.36, 2.08, 6.36, 2.08)['walk_minutes'], 'au moins 1 min');
    }

    public function test_the_guide_lists_active_establishments_with_walking_distances_nearest_first(): void
    {
        $centre = Landmark::create(['city_id' => $this->ouidah->id, 'name' => 'Centre historique', 'latitude' => 6.3628, 'longitude' => 2.0857, 'position' => 1]);
        $plage = Landmark::create(['city_id' => $this->ouidah->id, 'name' => 'Plage', 'latitude' => 6.3237, 'longitude' => 2.0897, 'position' => 2]);

        $far = $this->partner('Hôtel loin', PartnerType::Hotel, 6.3800, 2.0500);
        $far->roomTypes()->create(['name' => 'Double', 'capacity' => 2, 'quantity' => 3, 'price_per_night' => 25000]);
        $far->roomTypes()->create(['name' => 'Simple', 'capacity' => 1, 'quantity' => 3, 'price_per_night' => 15000]);
        $this->partner('Maquis du centre', PartnerType::Maquis, 6.3630, 2.0860);
        $this->partner('Auberge sans GPS', PartnerType::Hotel, null, null);
        $this->partner('Hôtel en attente', PartnerType::Hotel, 6.3629, 2.0858, PartnerStatus::Pending);
        $this->partner('Hôtel à Cotonou', PartnerType::Hotel, 6.36, 2.42, city: City::create(['name' => 'Cotonou', 'slug' => 'cotonou', 'is_active' => true]));

        $guide = $this->getJson('/api/v1/cities/ouidah/guide')->assertOk()
            ->assertHeader('Cache-Control', 'max-age=300, public')
            ->json();

        $this->assertSame(['Centre historique', 'Plage'], array_column($guide['landmarks'], 'name'));
        $this->assertSame(['Maquis du centre', 'Hôtel loin', 'Auberge sans GPS'], array_column($guide['partners'], 'name'), 'plus proche d\'abord, sans GPS à la fin, rien d\'inactif ni d\'une autre ville');

        [$maquis, $hotel, $noGps] = $guide['partners'];
        $this->assertSame('restauration', $maquis['category']);
        $this->assertSame($centre->id, $maquis['distances'][0]['landmark_id']);
        $this->assertLessThanOrEqual(2, $maquis['distances'][0]['walk_minutes']);
        $this->assertSame($plage->id, $maquis['distances'][1]['landmark_id']);
        $this->assertGreaterThan(50, $maquis['distances'][1]['walk_minutes'], 'le centre est à ~4,4 km de la plage');
        $this->assertSame('hebergement', $hotel['category']);
        $this->assertSame(15000, $hotel['price_from']);
        $this->assertFalse($noGps['located']);
        $this->assertSame([], $noGps['distances']);
        $this->assertArrayNotHasKey('payout_phone', $hotel, 'aucune donnée privée');
    }

    public function test_the_guide_survives_a_real_serialized_cache(): void
    {
        // Comme en local (database) et en production (redis) : le cache sérialise et refuse
        // de reconstruire des objets. Le deuxième appel est servi depuis le cache.
        config(['cache.default' => 'database']);
        Landmark::create(['city_id' => $this->ouidah->id, 'name' => 'Plage', 'latitude' => 6.3237, 'longitude' => 2.0897]);
        $this->partner('Maquis du centre', PartnerType::Maquis, 6.3630, 2.0860);

        $first = $this->getJson('/api/v1/cities/ouidah/guide')->assertOk()->json();
        $second = $this->getJson('/api/v1/cities/ouidah/guide')->assertOk()->json();

        $this->assertSame($first, $second);
        $this->assertTrue(array_is_list($second['partners']), 'partners doit rester une liste JSON');
        $this->assertTrue(array_is_list($second['landmarks']));
        $this->assertSame('Maquis du centre', $second['partners'][0]['name']);
    }

    public function test_an_unknown_or_closed_city_returns_404(): void
    {
        $this->getJson('/api/v1/cities/inconnue/guide')->assertNotFound();
        $this->ouidah->update(['is_active' => false]);
        $this->getJson('/api/v1/cities/ouidah/guide')->assertNotFound();
    }

    public function test_the_admin_manages_landmarks_and_the_page_updates_at_once(): void
    {
        $this->partner('Maquis du centre', PartnerType::Maquis, 6.3630, 2.0860);
        $this->getJson('/api/v1/cities/ouidah/guide')->assertJsonCount(0, 'landmarks'); // mis en cache

        Sanctum::actingAs(User::create(['phone' => '+2290190000000', 'name' => 'Admin', 'role' => UserRole::Admin]));
        $id = $this->postJson('/api/v1/admin/landmarks', ['city_id' => $this->ouidah->id, 'name' => 'Plage', 'latitude' => 6.3237, 'longitude' => 2.0897])
            ->assertCreated()->json('id');
        $this->postJson('/api/v1/admin/landmarks', ['city_id' => $this->ouidah->id, 'name' => 'Faux', 'latitude' => 120, 'longitude' => 2])->assertUnprocessable();

        $this->getJson('/api/v1/cities/ouidah/guide')->assertJsonCount(1, 'landmarks')->assertJsonPath('landmarks.0.name', 'Plage');

        $this->putJson("/api/v1/admin/landmarks/{$id}", ['city_id' => $this->ouidah->id, 'name' => 'Plage de Ouidah', 'latitude' => 6.3240, 'longitude' => 2.0900])->assertOk();
        $this->getJson('/api/v1/cities/ouidah/guide')->assertJsonPath('landmarks.0.name', 'Plage de Ouidah');
        $this->getJson('/api/v1/admin/landmarks?city=ouidah')->assertJsonCount(1);

        $this->deleteJson("/api/v1/admin/landmarks/{$id}")->assertNoContent();
        $this->getJson('/api/v1/cities/ouidah/guide')->assertJsonCount(0, 'landmarks');
    }

    public function test_only_admins_manage_landmarks(): void
    {
        Sanctum::actingAs($this->owner);
        $this->getJson('/api/v1/admin/landmarks')->assertForbidden();
    }

    public function test_a_partner_can_set_its_gps_position(): void
    {
        $partner = $this->partner('Auberge sans GPS', PartnerType::Hotel, null, null);
        $this->getJson('/api/v1/cities/ouidah/guide')->assertJsonPath('partners.0.located', false);
        Sanctum::actingAs($this->owner);

        $this->putJson('/api/v1/partner/profile', ['latitude' => 6.3631], ['X-Partner-Id' => $partner->id])->assertUnprocessable();
        $this->putJson('/api/v1/partner/profile', ['latitude' => 6.3631, 'longitude' => 2.0861], ['X-Partner-Id' => $partner->id])->assertOk();

        $this->assertEqualsWithDelta(6.3631, (float) $partner->fresh()->latitude, 0.00001);
        $this->getJson('/api/v1/cities/ouidah/guide')->assertJsonPath('partners.0.located', true);
    }

    private function partner(string $name, PartnerType $type, ?float $lat, ?float $lng, PartnerStatus $status = PartnerStatus::Active, ?City $city = null): Partner
    {
        $partner = new Partner([
            'owner_id' => $this->owner->id, 'city_id' => ($city ?? $this->ouidah)->id, 'type' => $type, 'name' => $name,
            'slug' => str($name)->slug(), 'phone' => '+2290197000001', 'payout_phone' => '+2290197000001',
            'payout_method' => PaymentMethod::MtnMomo, 'latitude' => $lat, 'longitude' => $lng,
        ]);
        $partner->status = $status;
        $partner->save();

        return $partner;
    }
}
