<?php

namespace Tests\Feature;

use App\Enums\BookingStatus;
use App\Models\Booking;
use App\Models\RoomType;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Présentation locale : le paiement simulé se valide seul, et la commande est refusée en production. */
class DemoLiveTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_confirms_a_simulated_payment_through_the_signed_webhook(): void
    {
        $this->seed(DatabaseSeeder::class);
        Storage::fake();
        Sanctum::actingAs(User::where('phone', '+2290190000001')->firstOrFail());
        $booking = $this->postJson('/api/v1/bookings', [
            'room_type_id' => RoomType::firstOrFail()->id, 'check_in' => today()->addDay()->toDateString(), 'check_out' => today()->addDays(2)->toDateString(),
        ])->assertCreated()->json('id');
        $this->postJson('/api/v1/payments', ['payable_type' => 'booking', 'payable_id' => $booking, 'method' => 'mtn_momo', 'phone' => '+2290190000001'])->assertSuccessful();

        $this->artisan('tripizi:demo-live', ['--once' => true, '--delai' => 0])->assertSuccessful();
        $this->assertSame(BookingStatus::Paid, Booking::findOrFail($booking)->status);
    }

    public function test_it_is_refused_in_production(): void
    {
        $this->app->detectEnvironment(fn () => 'production');
        $this->artisan('tripizi:demo-live', ['--once' => true])->assertFailed();
    }
}
