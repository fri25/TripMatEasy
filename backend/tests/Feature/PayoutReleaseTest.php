<?php

namespace Tests\Feature;

use App\Enums\BookingStatus;
use App\Enums\OrderStatus;
use App\Enums\PayoutStatus;
use App\Jobs\ProcessPayout;
use App\Models\Booking;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Payout;
use App\Models\RoomType;
use App\Models\Setting;
use App\Models\User;
use App\Services\Notifications\NotificationService;
use App\Services\Payments\Contracts\PaymentGateway;
use App\Services\Payments\Gateways\FakeGateway;
use Carbon\CarbonImmutable;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Tâche 5 : la part du partenaire attend l'arrivée du client (ou son départ, ou la
 * livraison du repas), et n'est jamais versée si la réservation est annulée avant.
 */
class PayoutReleaseTest extends TestCase
{
    use RefreshDatabase;

    private User $agent;

    private User $partnerOwner;

    private User $admin;

    private RoomType $room;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Storage::fake();
        config(['services.payment_gateway' => 'fake']);
        FakeGateway::reset();

        // Lundi 10 h, heure du Bénin : arrivée prévue dans 3 jours
        $this->travelTo(CarbonImmutable::parse('2027-01-04 10:00', 'Africa/Porto-Novo'));
        $this->agent = User::where('phone', '+2290190000001')->firstOrFail();
        $this->partnerOwner = User::where('phone', '+2290190000003')->firstOrFail();
        $this->admin = User::where('phone', '+2290190000000')->firstOrFail();
        $this->room = RoomType::where('name', 'Chambre climatisée')->firstOrFail();
    }

    protected function tearDown(): void
    {
        FakeGateway::reset();
        parent::tearDown();
    }

    public function test_by_default_the_payout_waits_for_the_partner_to_confirm_the_arrival(): void
    {
        $booking = $this->paidBooking();
        $payout = Payout::sole();
        $this->assertSame(PayoutStatus::OnHold, $payout->status);
        $this->assertSame('checkin', $payout->release_on);

        $this->checkIn($booking)->assertStatus(409); // pas avant le jour d'arrivée
        $this->assertSame(PayoutStatus::OnHold, $payout->fresh()->status);

        $this->travelTo(CarbonImmutable::parse('2027-01-07 15:00', 'Africa/Porto-Novo'));
        $this->checkIn($booking)->assertOk()->assertJsonPath('status', 'confirmed');

        $this->assertSame('partner', $booking->fresh()->checked_in_by);
        $this->assertSame(PayoutStatus::Sent, $payout->fresh()->status);
        $this->checkIn($booking)->assertStatus(409); // une seule fois
        $this->assertSame(1, Payout::count());
    }

    public function test_without_partner_action_the_arrival_is_confirmed_automatically_after_x_hours(): void
    {
        $booking = $this->paidBooking();

        // Arrivée le 07/01 : 36 h après minuit = le 08/01 à 12 h (heure du Bénin)
        $this->travelTo(CarbonImmutable::parse('2027-01-08 11:50', 'Africa/Porto-Novo'));
        $this->artisan('payouts:release')->expectsOutputToContain('0 arrivée')->assertSuccessful();
        $this->assertSame(PayoutStatus::OnHold, Payout::sole()->status);

        $this->travelTo(CarbonImmutable::parse('2027-01-08 12:05', 'Africa/Porto-Novo'));
        $this->artisan('payouts:release')->expectsOutputToContain('1 arrivée')->assertSuccessful();

        $this->assertSame('auto', $booking->fresh()->checked_in_by);
        $this->assertSame(PayoutStatus::Sent, Payout::sole()->status);
        $this->artisan('payouts:release')->expectsOutputToContain('0 reversement')->assertSuccessful();
    }

    public function test_the_delay_is_an_admin_setting(): void
    {
        Sanctum::actingAs($this->admin);
        $this->putJson('/api/v1/admin/settings', ['payout_delay_hours' => 12])->assertOk()->assertJsonPath('payout_delay_hours', 12);
        $this->putJson('/api/v1/admin/settings', ['payout_trigger' => 'jamais'])->assertUnprocessable();
        $this->putJson('/api/v1/admin/settings', [])->assertUnprocessable();
        $this->paidBooking();

        $this->travelTo(CarbonImmutable::parse('2027-01-07 12:05', 'Africa/Porto-Novo'));
        $this->artisan('payouts:release')->assertSuccessful();
        $this->assertSame(PayoutStatus::Sent, Payout::sole()->status);
    }

    public function test_a_dispute_blocks_the_payout_until_the_admin_settles_it(): void
    {
        $booking = $this->paidBooking();
        Sanctum::actingAs($this->admin);
        $this->putJson("/api/v1/admin/bookings/{$booking->id}/dispute", ['action' => 'hold', 'reason' => 'Le client dit que la chambre était occupée'])->assertOk();

        // Ni l'arrivée automatique, ni le bouton du partenaire ne déclenchent le versement
        $this->travelTo(CarbonImmutable::parse('2027-01-09 12:00', 'Africa/Porto-Novo'));
        $this->artisan('payouts:release')->assertSuccessful();
        $this->assertNull($booking->fresh()->checked_in_at);
        $this->checkIn($booking)->assertOk();
        $this->assertSame(PayoutStatus::OnHold, Payout::sole()->status);

        Sanctum::actingAs($this->admin);
        $this->putJson("/api/v1/admin/bookings/{$booking->id}/dispute", ['action' => 'pay_partner', 'reason' => 'Vérifié avec l\'hôtel'])->assertOk();
        $this->assertSame(PayoutStatus::Sent, Payout::sole()->status);
        $this->assertStringContainsString('Partenaire payé', $booking->fresh()->dispute_resolution);
    }

    public function test_a_dispute_settled_for_the_client_cancels_the_payout_and_flags_the_refund(): void
    {
        $booking = $this->paidBooking();
        Sanctum::actingAs($this->admin);
        $this->putJson("/api/v1/admin/bookings/{$booking->id}/dispute", ['action' => 'hold', 'reason' => 'Hôtel fermé'])->assertOk();
        $this->putJson("/api/v1/admin/bookings/{$booking->id}/dispute", ['action' => 'refund_client', 'reason' => 'Hôtel fermé, confirmé'])->assertOk();

        $this->assertSame(BookingStatus::ToRefund, $booking->fresh()->status);
        $this->assertSame(PayoutStatus::Cancelled, Payout::sole()->status);
        $this->assertNotNull(Payment::sole()->refund_required_at);

        $this->travelTo(CarbonImmutable::parse('2027-01-09 12:00', 'Africa/Porto-Novo'));
        $this->artisan('payouts:release')->assertSuccessful();
        $this->assertSame(PayoutStatus::Cancelled, Payout::sole()->status);
    }

    public function test_a_booking_cancelled_before_the_arrival_pays_nothing(): void
    {
        $booking = $this->paidBooking();

        $booking->update(['status' => BookingStatus::Cancelled, 'cancelled_at' => now(), 'cancellation_reason' => 'Mission annulée']);

        $payout = Payout::sole();
        $this->assertSame(PayoutStatus::Cancelled, $payout->status);
        $this->assertStringContainsString('Annulée', $payout->cancel_reason);

        // Même si un ancien job traîne dans la file, rien ne part
        (new ProcessPayout($payout->id))->handle(app(PaymentGateway::class), app(NotificationService::class));
        $this->assertSame(PayoutStatus::Cancelled, $payout->fresh()->status);
        $this->assertNull($payout->fresh()->sent_at);
    }

    public function test_the_admin_cannot_open_a_dispute_once_the_payout_is_sent(): void
    {
        $booking = $this->paidBooking();
        $this->travelTo(CarbonImmutable::parse('2027-01-07 15:00', 'Africa/Porto-Novo'));
        $this->checkIn($booking)->assertOk();

        Sanctum::actingAs($this->admin);
        $this->putJson("/api/v1/admin/bookings/{$booking->id}/dispute", ['action' => 'hold', 'reason' => 'Trop tard'])->assertStatus(409);
    }

    public function test_after_checkout_the_payout_waits_for_the_departure(): void
    {
        Setting::put('payout_trigger', 'after_checkout');
        $booking = $this->paidBooking(); // séjour du 07 au 09/01
        $this->assertSame('checkout', Payout::sole()->release_on);

        $this->travelTo(CarbonImmutable::parse('2027-01-07 15:00', 'Africa/Porto-Novo'));
        $this->checkIn($booking)->assertOk();
        $this->assertSame(PayoutStatus::OnHold, Payout::sole()->status);

        $this->travelTo(CarbonImmutable::parse('2027-01-10 12:05', 'Africa/Porto-Novo')); // départ 09/01 + 36 h
        $this->artisan('payouts:release')->expectsOutputToContain('1 reversement')->assertSuccessful();
        $this->assertSame(PayoutStatus::Sent, Payout::sole()->status);
    }

    public function test_immediate_pays_rooms_and_meals_at_once(): void
    {
        Setting::put('payout_trigger', 'immediate');
        $this->paidBooking();
        $this->paidOrder();

        $this->assertSame(2, Payout::where('status', PayoutStatus::Sent)->where('release_on', 'immediate')->count());
    }

    public function test_a_meal_is_paid_out_when_marked_delivered(): void
    {
        $order = $this->paidOrder();
        $this->assertSame('delivered', Payout::sole()->release_on);

        Sanctum::actingAs($this->partnerOwner);
        foreach (['preparing', 'ready'] as $step) {
            $this->putJson("/api/v1/partner/orders/{$order->id}/status", ['status' => $step], ['X-Partner-Id' => $order->partner_id])->assertOk();
            $this->assertSame(PayoutStatus::OnHold, Payout::sole()->status, "pas encore à l'étape {$step}");
        }
        $this->putJson("/api/v1/partner/orders/{$order->id}/status", ['status' => 'delivered'], ['X-Partner-Id' => $order->partner_id])->assertOk();

        $this->assertSame(PayoutStatus::Sent, Payout::sole()->status);
    }

    public function test_a_cancelled_meal_order_pays_nothing(): void
    {
        $order = $this->paidOrder();

        $order->update(['status' => OrderStatus::Cancelled]);

        $this->assertSame(PayoutStatus::Cancelled, Payout::sole()->status);
    }

    public function test_payouts_created_before_this_change_still_go_out(): void
    {
        $booking = $this->paidBooking();
        // Reversement « ancien modèle » : en attente, sans déclencheur
        Payout::sole()->update(['status' => PayoutStatus::Pending, 'release_on' => null]);

        ProcessPayout::dispatch(Payout::sole()->id);

        $this->assertSame(PayoutStatus::Sent, Payout::sole()->status);
        $this->assertNotNull($booking);
    }

    private function paidBooking(): Booking
    {
        Sanctum::actingAs($this->agent);
        $booking = Booking::find($this->postJson('/api/v1/bookings', [
            'room_type_id' => $this->room->id, 'check_in' => '2027-01-07', 'check_out' => '2027-01-09',
        ])->assertCreated()->json('id'));
        $payment = Payment::find($this->postJson('/api/v1/payments', [
            'payable_type' => 'booking', 'payable_id' => $booking->id, 'method' => 'mtn_momo', 'phone' => $this->agent->phone,
        ])->assertCreated()->json('id'));
        $this->approve($payment);

        return $booking->fresh();
    }

    private function paidOrder(): Order
    {
        $item = MenuItem::where('name', 'Riz sauce tomate poulet')->firstOrFail();
        Sanctum::actingAs($this->agent);
        $order = Order::find($this->postJson('/api/v1/orders', [
            'partner_id' => $item->partner_id, 'fulfillment' => 'pickup', 'items' => [['menu_item_id' => $item->id, 'quantity' => 2]],
        ])->assertCreated()->json('id'));
        $payment = Payment::find($this->postJson('/api/v1/payments', [
            'payable_type' => 'order', 'payable_id' => $order->id, 'method' => 'mtn_momo', 'phone' => $this->agent->phone,
        ])->assertCreated()->json('id'));
        $this->approve($payment);

        return $order->fresh();
    }

    private function checkIn(Booking $booking): TestResponse
    {
        Sanctum::actingAs($this->partnerOwner);

        return $this->postJson("/api/v1/partner/bookings/{$booking->id}/check-in", [], ['X-Partner-Id' => $booking->partner_id]);
    }

    private function approve(Payment $payment): void
    {
        $body = json_encode(['id' => 'evt_'.$payment->id, 'transaction_id' => $payment->provider_transaction_id, 'status' => 'approved']);
        $this->call('POST', '/api/v1/webhooks/payments', [], [], [], $this->transformHeadersToServerVars([
            'X-Fake-Signature' => hash_hmac('sha256', $body, config('app.key')), 'Content-Type' => 'application/json',
        ]), $body)->assertOk();
    }
}
