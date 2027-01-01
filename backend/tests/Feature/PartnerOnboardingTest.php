<?php

namespace Tests\Feature;

use App\Models\Partner;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Rattachement d'une fiche de prospection à son gérant, puis ajout de ses photos. */
class PartnerOnboardingTest extends TestCase
{
    use RefreshDatabase;

    private Partner $hotel;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Storage::fake('public');

        $this->hotel = Partner::hotels()->first();
        $this->hotel->photos()->create(['path' => 'illustrations/room-1.jpg', 'alt' => 'Illustration', 'position' => 0]);
    }

    public function test_admin_assigns_existing_establishment_to_its_real_owner(): void
    {
        Sanctum::actingAs(User::where('phone', '+2290190000000')->first());

        $this->putJson("/api/v1/admin/partners/{$this->hotel->id}/owner", [
            'owner_name' => 'Moussa', 'owner_phone' => '+2290197112233',
            'payout_phone' => '+2290197112233', 'payout_method' => 'moov_money',
        ])->assertOk()
            ->assertJsonPath('owner.phone', '+2290197112233')
            ->assertJsonPath('payout_method', 'moov_money');

        $owner = User::where('phone', '+2290197112233')->first();
        $this->assertSame('partner', $owner->role->value);
        $this->assertSame($owner->id, $this->hotel->fresh()->owner_id);
        $this->assertSame(1, Partner::where('name', $this->hotel->name)->count(), 'pas de doublon');

        // Le gérant voit désormais l'établissement dans son espace
        Sanctum::actingAs($owner);
        $this->getJson('/api/v1/partner/establishments')->assertOk()->assertJsonPath('0.id', $this->hotel->id);
    }

    public function test_admin_sets_status_and_verification_independently(): void
    {
        Sanctum::actingAs(User::where('phone', '+2290190000000')->first());
        $url = "/api/v1/admin/partners/{$this->hotel->id}/status";

        // Publié sans visite : visible, sans badge
        $this->putJson($url, ['status' => 'active', 'verified' => false])->assertOk()->assertJsonPath('verified_at', null);
        $this->getJson("/api/v1/partners/{$this->hotel->slug}")->assertOk();

        // Visite faite : badge, sans toucher au statut
        $this->putJson($url, ['verified' => true])->assertOk()->assertJsonPath('status', 'active');
        $this->assertNotNull($this->hotel->fresh()->verified_at);

        // Remis en attente : plus visible, le badge reste acquis
        $this->putJson($url, ['status' => 'pending'])->assertOk();
        $this->getJson("/api/v1/partners/{$this->hotel->slug}")->assertNotFound();
        $this->assertNotNull($this->hotel->fresh()->verified_at);

        $this->putJson($url, [])->assertUnprocessable();
    }

    public function test_assign_owner_is_admin_only_and_validates_phones(): void
    {
        Sanctum::actingAs($this->hotel->owner);
        $this->putJson("/api/v1/admin/partners/{$this->hotel->id}/owner", [])->assertForbidden();

        Sanctum::actingAs(User::where('phone', '+2290190000000')->first());
        $this->putJson("/api/v1/admin/partners/{$this->hotel->id}/owner", [
            'owner_name' => 'X', 'owner_phone' => '971122', 'payout_phone' => '+2290197112233', 'payout_method' => 'mtn_momo',
        ])->assertUnprocessable()->assertJsonValidationErrors('owner_phone');
    }

    public function test_first_real_photo_replaces_illustrations_and_is_compressed(): void
    {
        Sanctum::actingAs($this->hotel->owner);
        $headers = ['X-Partner-Id' => $this->hotel->id];

        $this->post('/api/v1/partner/photos', ['photo' => UploadedFile::fake()->image('facade.png', 3200, 2400)], $headers + ['Accept' => 'application/json'])
            ->assertCreated();

        $photos = $this->hotel->photos()->get();
        $this->assertCount(1, $photos, 'les illustrations ont disparu');
        $path = $photos[0]->path;
        $this->assertStringStartsWith("partners/{$this->hotel->id}/", $path);
        Storage::disk('public')->assertExists($path);
        [$w, $h] = getimagesizefromstring(Storage::disk('public')->get($path));
        $this->assertSame([1280, 960], [$w, $h]);

        // Deuxième photo, mise en couverture, puis suppression de la première
        $second = $this->post('/api/v1/partner/photos', ['photo' => UploadedFile::fake()->image('chambre.jpg', 800, 600)], $headers + ['Accept' => 'application/json'])
            ->assertCreated()->json('id');
        $this->putJson("/api/v1/partner/photos/{$second}/cover", [], $headers)->assertOk()->assertJsonPath('0.id', $second);
        $this->deleteJson("/api/v1/partner/photos/{$photos[0]->id}", [], $headers)->assertOk()->assertJsonCount(1);
        Storage::disk('public')->assertMissing($path);
    }

    public function test_partner_cannot_touch_another_establishments_photos(): void
    {
        $photo = $this->hotel->photos()->first();
        Sanctum::actingAs(User::create(['phone' => '+2290197000000', 'name' => 'Autre', 'role' => 'partner']));

        $this->deleteJson("/api/v1/partner/photos/{$photo->id}")->assertNotFound();
        $this->assertNotNull($photo->fresh());
    }

    public function test_rejects_non_images(): void
    {
        Sanctum::actingAs($this->hotel->owner);
        $this->post('/api/v1/partner/photos', ['photo' => UploadedFile::fake()->create('devis.pdf', 100, 'application/pdf')], ['X-Partner-Id' => $this->hotel->id, 'Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors('photo');
        $this->assertSame('illustrations/room-1.jpg', $this->hotel->photos()->value('path'));
    }

    public function test_pressing_save_several_times_creates_one_establishment(): void
    {
        Sanctum::actingAs(User::where('phone', '+2290190000000')->first());
        $form = ['owner_name' => 'Awa', 'owner_phone' => '+2290197000011', 'type' => 'restaurant', 'name' => 'Chez Awa', 'city_id' => $this->hotel->city_id,
            'phone' => '+2290197000011', 'payout_phone' => '+2290197000011', 'payout_method' => 'mtn_momo'];

        $this->postJson('/api/v1/admin/partners', $form)->assertCreated();
        $this->postJson('/api/v1/admin/partners', $form)->assertJsonValidationErrors('name');
        $this->postJson('/api/v1/admin/partners', ['name' => ' chez  AWA '] + $form)->assertJsonValidationErrors('name');
        $this->assertSame(1, Partner::where('name', 'Chez Awa')->count());

        // Le même gérant peut avoir un autre établissement
        $this->postJson('/api/v1/admin/partners', ['name' => 'Chez Awa 2'] + $form)->assertCreated();
        $this->postJson('/api/v1/admin/partners', ['type' => 'hotel'] + $form)->assertCreated();
    }

    public function test_admin_manages_the_photos_of_any_establishment(): void
    {
        $headers = ['X-Partner-Id' => $this->hotel->id, 'Accept' => 'application/json'];
        $send = fn (string $name) => $this->post('/api/v1/admin/photos', ['photo' => UploadedFile::fake()->image($name, 800, 600)], $headers);

        Sanctum::actingAs(User::where('phone', '+2290190000001')->first());
        $send('intrus.jpg')->assertForbidden();

        Sanctum::actingAs(User::where('phone', '+2290190000000')->first());
        $first = $send('facade.jpg')->assertCreated()->json('id');
        $second = $send('salle.jpg')->assertCreated()->json('id');
        $this->getJson('/api/v1/admin/photos', $headers)->assertOk()->assertJsonCount(2);
        $this->putJson("/api/v1/admin/photos/{$second}/cover", [], $headers)->assertOk()->assertJsonPath('0.id', $second);
        $this->deleteJson("/api/v1/admin/photos/{$first}", [], $headers)->assertOk()->assertJsonCount(1);
        $this->getJson('/api/v1/admin/photos')->assertNotFound();
    }

    public function test_admin_completes_a_restaurant_until_it_shows_up_nearby(): void
    {
        Sanctum::actingAs(User::where('phone', '+2290190000000')->first());
        $id = $this->postJson('/api/v1/admin/partners', ['owner_name' => 'Awa', 'owner_phone' => '+2290197000011', 'type' => 'restaurant', 'name' => 'Chez Awa',
            'city_id' => $this->hotel->city_id, 'phone' => '+2290197000011', 'payout_phone' => '+2290197000011', 'payout_method' => 'mtn_momo'])->json('id');
        $headers = ['X-Partner-Id' => $id];

        $category = $this->postJson('/api/v1/admin/menu-categories', ['name' => 'Plats'], $headers)->assertCreated()->json('id');
        $item = $this->postJson('/api/v1/admin/menu-items', ['name' => 'Akassa', 'price' => 1000, 'menu_category_id' => $category, 'is_available' => true], $headers)->assertSuccessful()->json('id');
        $this->putJson("/api/v1/admin/menu-items/{$item}", ['name' => 'Akassa poisson', 'price' => 1200], $headers)->assertOk();
        $this->putJson("/api/v1/admin/menu-items/{$item}", ['name' => 'X', 'price' => 1], ['X-Partner-Id' => $this->hotel->id])->assertNotFound();
        $this->putJson('/api/v1/admin/profile', ['latitude' => 6.3628, 'longitude' => 2.0857], $headers)->assertOk();
        $this->putJson("/api/v1/admin/partners/{$id}/status", ['status' => 'active', 'verified' => true])->assertOk();

        $this->getJson('/api/v1/admin/profile', $headers)->assertOk()->assertJsonPath('menu_categories.0.items.0.name', 'Akassa poisson');
        $this->assertContains('Chez Awa', array_column($this->getJson('/api/v1/nearby?lat=6.363&lng=2.086')->json('partners'), 'name'));

        Sanctum::actingAs(User::where('phone', '+2290190000001')->first());
        $this->postJson('/api/v1/admin/menu-items', ['name' => 'Y', 'price' => 1], $headers)->assertForbidden();
        $this->deleteJson("/api/v1/admin/partners/{$id}")->assertForbidden();
    }

    public function test_admin_deletes_a_duplicate_but_never_an_establishment_with_history(): void
    {
        $agent = User::where('phone', '+2290190000001')->first();
        $copy = $this->hotel->replicate()->fill(['slug' => 'copie']);
        $copy->save();
        \App\Models\Order::forceCreate(['reference' => 'CMD-TEST', 'user_id' => $agent->id, 'partner_id' => $this->hotel->id, 'fulfillment' => 'pickup',
            'status' => 'pending_payment', 'subtotal' => 1000, 'total_amount' => 1000]);
        Sanctum::actingAs(User::where('phone', '+2290190000000')->first());

        $this->deleteJson("/api/v1/admin/partners/{$copy->id}")->assertOk();
        $this->assertSoftDeleted($copy);
        $this->assertNotContains($copy->id, array_column($this->getJson('/api/v1/admin/partners')->json('data'), 'id'));

        $this->deleteJson("/api/v1/admin/partners/{$this->hotel->id}")->assertConflict();
        $this->assertNotSoftDeleted($this->hotel);
    }
}
