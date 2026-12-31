<?php

namespace Tests\Feature;

use App\Enums\PartnerStatus;
use App\Models\City;
use App\Models\Partner;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Ouidah est créée par une migration, en production seulement. */
class OuidahMigrationTest extends TestCase
{
    use RefreshDatabase;

    private function migrateIn(string $environment): void
    {
        $this->app['env'] = $environment;
        try {
            (require database_path('migrations/2026_12_31_000001_import_ouidah.php'))->up();
        } finally {
            $this->app['env'] = 'testing';
        }
    }

    public function test_it_creates_nothing_outside_production(): void
    {
        $this->migrateIn('local');

        $this->assertSame(0, City::count());
        $this->assertSame(0, Partner::count());
    }

    public function test_it_opens_ouidah_with_13_hidden_places(): void
    {
        $this->migrateIn('production');

        $this->assertTrue(City::where('slug', 'ouidah')->firstOrFail()->is_active);
        $this->assertSame(13, Partner::where('status', PartnerStatus::Prospect)->count());
        $this->assertSame(13, Partner::count());
        $this->getJson('/api/v1/hotels?city=ouidah')->assertOk()->assertJsonCount(0);
        $this->getJson('/api/v1/eateries?city=ouidah')->assertOk()->assertJsonCount(0);
    }

    public function test_running_it_again_keeps_what_the_admin_changed(): void
    {
        $this->migrateIn('production');
        $partner = Partner::where('name', 'Kolè')->firstOrFail();
        $partner->forceFill(['status' => PartnerStatus::Active, 'phone' => '+2290196000002'])->save();

        $this->migrateIn('production');

        $this->assertSame(13, Partner::count());
        $this->assertSame(PartnerStatus::Active, $partner->fresh()->status);
        $this->assertSame('+2290196000002', $partner->fresh()->phone);
    }
}
