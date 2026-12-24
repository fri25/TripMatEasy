<?php

namespace Tests\Feature;

use App\Enums\PartnerStatus;
use App\Enums\UserRole;
use App\Models\City;
use App\Models\Partner;
use App\Models\User;
use Database\Seeders\ProductionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProductionSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_fills_an_empty_production_database_without_demo_data(): void
    {
        Storage::fake('public');
        config(['platform.admin.phone' => '+2290197000000']);

        $this->seed(ProductionSeeder::class);
        $this->seed(ProductionSeeder::class); // rejouable

        $this->assertSame(0, City::where('is_active', false)->count());
        $this->assertTrue(City::where('slug', 'tanguieta')->exists());

        $hotels = Partner::all();
        $this->assertCount(21, $hotels);
        $this->assertTrue($hotels->every(fn ($p) => $p->status === PartnerStatus::Active && $p->verified_at === null));
        Storage::disk('public')->assertExists('illustrations/room-1.jpg');
        Storage::disk('public')->assertExists($hotels->first()->photos()->first()->path);

        $this->assertSame(UserRole::Admin, User::where('phone', '+2290197000000')->value('role'));
        $this->assertFalse(User::where('phone', '+2290190000000')->exists(), 'aucun compte de démo');

        $this->getJson('/api/v1/hotels?city=tanguieta')->assertOk()->assertJsonCount(5);
    }

    public function test_it_never_republishes_a_suspended_establishment(): void
    {
        Storage::fake('public');
        $this->seed(ProductionSeeder::class);
        $suspended = Partner::first();
        $suspended->forceFill(['status' => PartnerStatus::Suspended])->save();

        $this->seed(ProductionSeeder::class);

        $this->assertSame(PartnerStatus::Suspended, $suspended->fresh()->status);
    }
}
