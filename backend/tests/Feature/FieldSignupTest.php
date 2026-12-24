<?php

namespace Tests\Feature;

use App\Enums\PartnerStatus;
use App\Models\City;
use App\Models\NotificationLog;
use App\Models\Partner;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Inscription terrain d'un vendeur : actif, visible dans « autour de moi », lien WhatsApp.
 */
class FieldSignupTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Storage::fake('public');
        City::create(['name' => 'Ouidah', 'slug' => 'ouidah', 'is_active' => true]);
    }

    public function test_admin_signs_up_a_vendor_who_is_visible_at_once(): void
    {
        Sanctum::actingAs(User::where('phone', '+2290190000000')->first());

        $res = $this->post('/api/v1/admin/vendors/field-signup', [
            'name' => 'Chez Maman Akassa', 'type' => 'stand', 'district' => 'Marché',
            'whatsapp' => '+2290197000001', 'payout_phone' => '+2290197000002', 'payout_method' => 'moov_money',
            'latitude' => '6.362', 'longitude' => '2.085',
            'photo' => UploadedFile::fake()->image('stand.jpg', 800, 600),
            'items' => [
                ['name' => 'Akassa sauce poisson', 'price' => 1000, 'photo' => UploadedFile::fake()->image('plat.jpg')],
                ['name' => 'Ablo', 'price' => 500],
            ],
        ], ['Accept' => 'application/json'])->assertCreated();

        $partner = Partner::where('name', 'Chez Maman Akassa')->sole();
        $this->assertSame(PartnerStatus::Active, $partner->status);
        $this->assertTrue($partner->is_open);
        $this->assertNotNull($partner->verified_at);
        $this->assertSame(2, $partner->menuItems()->count());
        $this->assertSame(1, $partner->photos()->count());
        $this->assertSame('+2290197000002', $partner->payout_phone);
        $this->assertStringContainsString('/p/vendeur/', $res->json('vendor_link'));
        $this->assertTrue(NotificationLog::where('template', 'vendor_welcome')->where('to', '+2290197000001')->exists());

        $names = array_column($this->getJson('/api/v1/nearby?lat=6.362&lng=2.085')->json('partners'), 'name');
        $this->assertContains('Chez Maman Akassa', $names);
    }

    public function test_gps_position_and_a_menu_are_required(): void
    {
        Sanctum::actingAs(User::where('phone', '+2290190000000')->first());

        $this->postJson('/api/v1/admin/vendors/field-signup', [
            'name' => 'Sans GPS', 'type' => 'maquis', 'whatsapp' => '+2290197000001', 'payout_phone' => '+2290197000001', 'payout_method' => 'mtn_momo',
        ])->assertUnprocessable()->assertJsonValidationErrors(['latitude', 'longitude', 'items']);
        $this->assertSame(0, Partner::where('name', 'Sans GPS')->count());
    }

    public function test_only_admins_can_sign_up_vendors(): void
    {
        Sanctum::actingAs(User::where('phone', '+2290190000001')->first());

        $this->postJson('/api/v1/admin/vendors/field-signup', [])->assertForbidden();
    }

    public function test_csv_imports_are_invisible_prospects(): void
    {
        $csv = tempnam(sys_get_temp_dir(), 'csv');
        file_put_contents($csv, "nom;type;ville;adresse;telephone;latitude;longitude\nMaquis repéré;maquis;Ouidah;Rue du Fort;+2290197000009;6,3621;2,0850\n");

        $this->artisan('tripmateasy:import-data', ['fichier' => $csv])->assertSuccessful();
        unlink($csv);

        $partner = Partner::where('name', 'Maquis repéré')->sole();
        $this->assertSame(PartnerStatus::Prospect, $partner->status);
        $partner->menuItems()->create(['name' => 'Riz', 'price' => 800, 'is_available' => true]);
        $this->assertNotContains('Maquis repéré', array_column($this->getJson('/api/v1/nearby?lat=6.362&lng=2.085')->json('partners'), 'name'));
        $this->get("/api/v1/partners/{$partner->slug}")->assertNotFound();
    }
}
