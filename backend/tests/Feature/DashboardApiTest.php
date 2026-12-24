<?php

namespace Tests\Feature;

use App\Models\City;
use App\Models\RoomType;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DashboardApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_partner_sees_own_establishments_and_calendar(): void
    {
        Sanctum::actingAs(User::where('phone', '+2290190000003')->first());

        $this->getJson('/api/v1/partner/establishments')->assertOk()->assertJsonCount(2);

        $room = RoomType::where('name', 'Chambre climatisée')->first();
        $hotelId = $room->partner_id;
        $this->getJson("/api/v1/partner/room-types/{$room->id}/availability", ['X-Partner-Id' => $hotelId])
            ->assertOk()->assertJsonCount(14, 'days')->assertJsonPath('days.0.stock', 8);

        $this->putJson("/api/v1/partner/room-types/{$room->id}/availability", ['days' => [['date' => today()->toDateString(), 'available' => 3]]], ['X-Partner-Id' => $hotelId])->assertOk();
        $this->getJson("/api/v1/partner/room-types/{$room->id}/availability", ['X-Partner-Id' => $hotelId])->assertJsonPath('days.0.stock', 3);
    }

    public function test_partner_cannot_read_another_owners_room(): void
    {
        $other = User::create(['phone' => '+2290197000000', 'name' => 'Autre', 'role' => 'partner']);
        Sanctum::actingAs($other);
        $room = RoomType::first();
        $this->getJson("/api/v1/partner/room-types/{$room->id}/availability")->assertNotFound();
    }

    public function test_admin_creates_pending_partner_and_reads_stats(): void
    {
        Sanctum::actingAs(User::where('phone', '+2290190000000')->first());

        $this->postJson('/api/v1/admin/partners', [
            'owner_name' => 'Awa', 'owner_phone' => '+2290196000000', 'type' => 'maquis', 'name' => 'Chez Awa',
            'city_id' => City::where('slug', 'tanguieta')->value('id'), 'phone' => '+2290196000000',
            'payout_phone' => '+2290196000000', 'payout_method' => 'mtn_momo',
        ])->assertCreated()->assertJsonPath('status', 'pending');

        $this->assertSame('partner', User::where('phone', '+2290196000000')->first()->role->value);

        $this->getJson('/api/v1/admin/stats')->assertOk()
            ->assertJsonCount(30, 'series')
            ->assertJsonPath('pending_partners', 1);
    }

    public function test_public_catalog_hides_payout_details(): void
    {
        $hotel = $this->getJson('/api/v1/hotels?city=tanguieta')->assertOk()->json('0');
        $this->assertArrayNotHasKey('payout_phone', $hotel);
        $this->assertArrayNotHasKey('commission_rate', $hotel);
        $this->assertArrayNotHasKey('owner_id', $hotel);
        $this->getJson('/api/v1/partners/hotel-demo-pendjari')->assertOk()->assertJsonMissingPath('payout_phone');

        Sanctum::actingAs(User::where('phone', '+2290190000003')->first());
        $this->getJson('/api/v1/partner/profile')->assertOk()->assertJsonPath('payout_phone', '+2290190000003');
    }
}
