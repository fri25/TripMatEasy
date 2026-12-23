<?php

namespace Tests\Feature;

use App\Enums\PartnerStatus;
use App\Models\Order;
use App\Models\Partner;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * Démo Tripizi : jamais en production, relançable sans doublons, visible dans « autour de moi ».
 */
class OuidahDemoSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_demo_fills_ouidah_and_can_run_twice(): void
    {
        Storage::fake('public');
        $this->seed(DatabaseSeeder::class);

        $this->artisan('tripizi:demo')->assertSuccessful();
        $partners = Partner::count();
        $orders = Order::count();
        $this->artisan('tripizi:demo')->assertSuccessful();

        $this->assertSame($partners, Partner::count(), 'pas de doublon');
        $this->assertSame($orders, Order::count());
        $this->assertGreaterThan(30, $orders);
        $this->assertSame(PartnerStatus::Prospect, Partner::where('slug', 'maquis-repere-prospect-ouidah')->value('status'));
        Storage::disk('public')->assertExists('demo/ouidah/akassa-sauce.jpg');

        $names = array_column($this->getJson('/api/v1/nearby?lat=6.362&lng=2.085')->json('partners'), 'name');
        $this->assertContains('Chez Maman Akassa', $names);
        $this->assertNotContains('Maquis repéré (prospect)', $names);
        $this->assertNotContains('Watché Express', $names, 'fermé');
        $this->getJson('/api/v1/admin/festival')->assertUnauthorized();
    }

    public function test_demo_refuses_to_run_in_production(): void
    {
        $this->app['env'] = 'production';

        $this->artisan('tripizi:demo')->assertFailed();
        $this->assertSame(0, Partner::count());
    }
}
