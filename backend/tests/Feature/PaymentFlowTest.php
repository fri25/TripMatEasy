<?php

namespace Tests\Feature;

use App\Enums\BookingStatus;
use App\Enums\PayoutStatus;
use App\Models\Booking;
use App\Models\OtpCode;
use App\Models\Payout;
use App\Models\RoomType;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PaymentFlowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Storage::fake();
        config(['services.payment_gateway' => 'fake']);
    }

    public function test_booking_payment_splits_10_90_and_is_idempotent(): void
    {
        $agent = User::where('phone', '+2290190000001')->first();
        Sanctum::actingAs($agent);
        $room = RoomType::where('name', 'Chambre climatisée')->first();

        $booking = $this->postJson('/api/v1/bookings', [
            'room_type_id' => $room->id,
            'check_in' => today()->addDays(3)->toDateString(),
            'check_out' => today()->addDays(5)->toDateString(),
        ])->assertCreated()->json();

        $this->assertSame(30000, $booking['total_amount']);

        $payment = $this->postJson('/api/v1/payments', [
            'payable_type' => 'booking', 'payable_id' => $booking['id'],
            'method' => 'mtn_momo', 'phone' => '+2290190000001',
        ])->assertCreated()->json();

        $body = json_encode(['id' => 'evt_1', 'type' => 'transaction.approved', 'transaction_id' => $payment['provider_transaction_id'], 'status' => 'approved', 'fee' => 500]);
        $sign = fn ($b) => ['X-Fake-Signature' => hash_hmac('sha256', $b, config('app.key')), 'Content-Type' => 'application/json'];

        $this->call('POST', '/api/v1/webhooks/payments', [], [], [], $this->transformHeadersToServerVars($sign($body)), $body)->assertOk();

        $this->assertSame(BookingStatus::Paid, Booking::find($booking['id'])->status);
        $payout = Payout::sole();
        $this->assertSame(3000, (int) $payout->commission_amount);
        $this->assertSame(27000, (int) $payout->net_amount);
        // Par défaut, la part du partenaire attend l'arrivée du client (PayoutReleaseTest)
        $this->assertSame(PayoutStatus::OnHold, $payout->status);
        $this->assertDatabaseHas('documents', ['type' => 'receipt', 'amount' => 30000]);

        // Rejeu du même évènement puis nouvel évènement pour la même transaction : aucun second reversement
        $this->call('POST', '/api/v1/webhooks/payments', [], [], [], $this->transformHeadersToServerVars($sign($body)), $body)->assertOk();
        $body2 = str_replace('evt_1', 'evt_2', $body);
        $this->call('POST', '/api/v1/webhooks/payments', [], [], [], $this->transformHeadersToServerVars($sign($body2)), $body2)->assertOk();
        $this->assertSame(1, Payout::count());
    }

    public function test_webhook_with_bad_signature_is_rejected(): void
    {
        $body = json_encode(['id' => 'evt_x', 'transaction_id' => 'whatever', 'status' => 'approved']);
        $this->call('POST', '/api/v1/webhooks/payments', [], [], [], $this->transformHeadersToServerVars(['X-Fake-Signature' => 'nope', 'Content-Type' => 'application/json']), $body)
            ->assertStatus(400);
        $this->assertSame(0, Payout::count());
    }

    public function test_partner_routes_are_forbidden_to_agents(): void
    {
        Sanctum::actingAs(User::where('phone', '+2290190000001')->first());
        $this->getJson('/api/v1/partner/profile')->assertForbidden();
        $this->getJson('/api/v1/admin/stats')->assertForbidden();
    }

    public function test_otp_login_creates_agent(): void
    {
        $this->postJson('/api/v1/auth/otp', ['phone' => '+2290191112233'])->assertOk();
        $otp = OtpCode::latest('id')->first();
        // Le code n'est stocké que haché : on force un code connu pour le test
        $otp->update(['code_hash' => Hash::make('123456')]);

        $this->postJson('/api/v1/auth/verify', ['phone' => '+2290191112233', 'code' => '000000'])->assertUnprocessable();
        $this->postJson('/api/v1/auth/verify', ['phone' => '+2290191112233', 'code' => '123456'])
            ->assertOk()->assertJsonPath('profile_complete', false);
    }
}
