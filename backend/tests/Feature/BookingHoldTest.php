<?php

namespace Tests\Feature;

use App\Enums\BookingStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Booking;
use App\Models\Document;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Payout;
use App\Models\RoomType;
use App\Models\Setting;
use App\Models\User;
use App\Services\Payments\Gateways\FakeGateway;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Tâche 4 : la chambre est bloquée pendant le paiement, puis libérée ; paiement tardif.
 * La course sur la dernière chambre (verrou PostgreSQL) est testée dans LastRoomRaceTest.
 */
class BookingHoldTest extends TestCase
{
    use RefreshDatabase;

    private RoomType $room;

    private User $agent;

    private User $other;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Storage::fake();
        config(['services.payment_gateway' => 'fake']);
        FakeGateway::reset();

        $this->room = RoomType::where('name', 'Chambre climatisée')->firstOrFail();
        $this->room->update(['quantity' => 1]); // une seule chambre : la dernière
        $this->agent = User::where('phone', '+2290190000001')->firstOrFail();
        $this->other = User::create(['phone' => '+2290190000011', 'name' => 'Autre agent']);
    }

    protected function tearDown(): void
    {
        FakeGateway::reset();
        parent::tearDown();
    }

    public function test_a_new_booking_holds_the_room_for_the_configured_delay(): void
    {
        $booking = $this->book($this->agent)->assertCreated();
        $this->assertEqualsWithDelta(now()->addMinutes(10)->timestamp, strtotime($booking->json('expires_at')), 2);

        Setting::put('booking_hold_minutes', 15);
        $this->room->update(['quantity' => 2]);
        $second = $this->book($this->other)->assertCreated();
        $this->assertEqualsWithDelta(now()->addMinutes(15)->timestamp, strtotime($second->json('expires_at')), 2);
    }

    public function test_a_suspended_hotel_or_a_withdrawn_room_cannot_be_booked(): void
    {
        $this->room->update(['is_active' => false]);
        $this->book($this->agent)->assertUnprocessable();

        $this->room->update(['is_active' => true]);
        $this->room->partner->forceFill(['status' => \App\Enums\PartnerStatus::Suspended])->save();
        $this->book($this->agent)->assertUnprocessable();
        $this->assertSame(0, Booking::where('room_type_id', $this->room->id)->count());
    }

    public function test_the_last_room_cannot_be_taken_while_held_then_is_released_on_expiry(): void
    {
        $this->book($this->agent)->assertCreated();

        $this->travel(9)->minutes();
        $this->book($this->other)->assertUnprocessable()->assertJsonValidationErrors('room_type_id');

        // Après le délai, la chambre est libre, même avant le passage de la tâche planifiée
        $this->travel(2)->minutes();
        $this->book($this->other)->assertCreated();
    }

    public function test_the_scheduled_task_cancels_expired_bookings_only(): void
    {
        $this->room->update(['quantity' => 3]);
        $expired = Booking::find($this->book($this->agent)->json('id'));
        $this->travel(11)->minutes();
        $fresh = Booking::find($this->book($this->other)->json('id'));

        $this->artisan('schedule:run')->assertSuccessful();

        $this->assertSame(BookingStatus::Cancelled, $expired->fresh()->status);
        $this->assertSame(Booking::EXPIRY_REASON, $expired->fresh()->cancellation_reason);
        $this->assertSame(BookingStatus::PendingPayment, $fresh->fresh()->status);
    }

    public function test_paying_an_expired_booking_is_refused_and_each_attempt_extends_the_hold(): void
    {
        $booking = Booking::find($this->book($this->agent)->json('id'));

        $this->travel(8)->minutes();
        $this->pay($booking)->assertCreated();
        $this->assertTrue($booking->fresh()->expires_at->greaterThan(now()->addMinutes(9)), 'prolongé pendant la validation sur le téléphone');

        $this->pay($booking)->assertCreated();
        $this->pay($booking)->assertCreated();
        $this->pay($booking)->assertStatus(429); // 3 essais maximum

        $other = Booking::find($this->book($this->other, rooms: 1, days: 10)->json('id'));
        $this->travel(11)->minutes();
        $this->pay($other, $this->other)->assertStatus(409)->assertJsonFragment(['message' => 'Le délai de paiement de cette réservation est dépassé : la chambre a été libérée. Refaites la réservation.']);
    }

    public function test_a_payment_within_the_delay_confirms_the_booking(): void
    {
        $booking = Booking::find($this->book($this->agent)->json('id'));
        $payment = $this->payAndApprove($booking);

        $this->assertSame(BookingStatus::Paid, $booking->fresh()->status);
        $this->assertNull($payment->fresh()->refund_required_at);
        $this->assertSame(1, Payout::count());
    }

    public function test_a_late_payment_is_accepted_if_the_room_is_still_free(): void
    {
        $booking = Booking::find($this->book($this->agent)->json('id'));
        $payment = Payment::find($this->pay($booking)->json('id'));

        $this->travel(11)->minutes();
        $this->artisan('schedule:run'); // la réservation expire et est annulée
        $this->assertSame(BookingStatus::Cancelled, $booking->fresh()->status);

        $this->approve($payment);

        $this->assertSame(BookingStatus::Paid, $booking->fresh()->status);
        $this->assertNull($booking->fresh()->cancellation_reason);
        $this->assertNull($payment->fresh()->refund_required_at);
        $this->assertSame(1, Payout::count());
    }

    public function test_a_late_payment_when_the_room_was_taken_is_marked_to_refund(): void
    {
        Log::spy();
        $booking = Booking::find($this->book($this->agent)->json('id'));
        $payment = Payment::find($this->pay($booking)->json('id'));

        $this->travel(11)->minutes();
        $taker = Booking::find($this->book($this->other)->json('id')); // reprend la chambre libérée
        $this->payAndApprove($taker, $this->other);

        $this->approve($payment); // le premier paiement arrive enfin

        $this->assertSame(BookingStatus::ToRefund, $booking->fresh()->status);
        $this->assertSame(BookingStatus::Paid, $taker->fresh()->status);
        $this->assertSame(PaymentStatus::Approved, $payment->fresh()->status, 'l\'argent est bien reçu');
        $this->assertNotNull($payment->fresh()->refund_required_at);
        $this->assertStringContainsString('plus de chambre libre', $payment->fresh()->refund_reason);
        $this->assertSame(0, Payout::where('payment_id', $payment->id)->count(), 'aucun reversement');
        $this->assertSame(0, Document::where('documentable_type', $payment->getMorphClass())->where('documentable_id', $payment->id)->count(), 'aucun reçu');
        $this->assertSame(1, Document::where('type', 'receipt')->count(), 'seul le paiement honoré a un reçu');
        Log::shouldHaveReceived('critical')->withArgs(fn ($m) => str_contains($m, 'À REMBOURSER'));
    }

    public function test_bookings_cancelled_by_the_old_rule_are_also_handled_as_late_payments(): void
    {
        $booking = Booking::find($this->book($this->agent)->json('id'));
        $payment = Payment::find($this->pay($booking)->json('id'));
        $booking->update(['status' => BookingStatus::Cancelled, 'cancelled_at' => now(), 'cancellation_reason' => 'Paiement non reçu']);

        $this->approve($payment);

        $this->assertSame(BookingStatus::Paid, $booking->fresh()->status);
    }

    public function test_a_second_payment_for_the_same_booking_is_marked_to_refund(): void
    {
        $booking = Booking::find($this->book($this->agent)->json('id'));
        $first = Payment::find($this->pay($booking)->json('id'));
        $second = Payment::find($this->pay($booking)->json('id')); // deux demandes validées sur le téléphone

        $this->approve($first);
        $this->approve($second);

        $this->assertSame(BookingStatus::Paid, $booking->fresh()->status);
        $this->assertNull($first->fresh()->refund_required_at);
        $this->assertNotNull($second->fresh()->refund_required_at);
        $this->assertStringContainsString('en double', $second->fresh()->refund_reason);
        $this->assertSame(1, Payout::count(), 'le partenaire n\'est payé qu\'une fois');
    }

    public function test_a_meal_order_paid_after_its_cancellation_is_marked_to_refund(): void
    {
        $item = MenuItem::where('name', 'Riz sauce tomate poulet')->firstOrFail();
        Sanctum::actingAs($this->agent);
        $order = Order::find($this->postJson('/api/v1/orders', [
            'partner_id' => $item->partner_id, 'items' => [['menu_item_id' => $item->id, 'quantity' => 1]], 'fulfillment' => 'pickup',
        ])->assertCreated()->json('id'));
        $payment = Payment::find($this->postJson('/api/v1/payments', [
            'payable_type' => 'order', 'payable_id' => $order->id, 'method' => 'mtn_momo', 'phone' => $this->agent->phone,
        ])->assertCreated()->json('id'));
        $order->update(['status' => OrderStatus::Cancelled]);

        $this->approve($payment);

        $this->assertSame(OrderStatus::Cancelled, $order->fresh()->status);
        $this->assertNotNull($payment->fresh()->refund_required_at);
        $this->assertSame(0, Payout::count());
    }

    public function test_the_admin_can_change_the_delay(): void
    {
        Sanctum::actingAs(User::where('phone', '+2290190000000')->firstOrFail());

        $this->putJson('/api/v1/admin/settings', ['booking_hold_minutes' => 20])->assertOk()->assertJsonPath('booking_hold_minutes', 20);
        $this->putJson('/api/v1/admin/settings', ['booking_hold_minutes' => 2])->assertUnprocessable();
        $this->getJson('/api/v1/admin/settings')->assertJsonPath('commission_rate', 10);
        $this->assertSame(20, Booking::holdMinutes());
    }

    private function book(User $user, int $rooms = 1, int $days = 3): TestResponse
    {
        Sanctum::actingAs($user);

        return $this->postJson('/api/v1/bookings', [
            'room_type_id' => $this->room->id, 'rooms' => $rooms,
            'check_in' => today()->addDays($days)->toDateString(),
            'check_out' => today()->addDays($days + 2)->toDateString(),
        ]);
    }

    private function pay(Booking $booking, ?User $user = null): TestResponse
    {
        Sanctum::actingAs($user ?? $this->agent);

        return $this->postJson('/api/v1/payments', [
            'payable_type' => 'booking', 'payable_id' => $booking->id, 'method' => 'mtn_momo', 'phone' => ($user ?? $this->agent)->phone,
        ]);
    }

    private function payAndApprove(Booking $booking, ?User $user = null): Payment
    {
        $payment = Payment::find($this->pay($booking, $user)->assertCreated()->json('id'));
        $this->approve($payment);

        return $payment;
    }

    /** Webhook signé « approved », confirmé par l'agrégateur simulé. */
    private function approve(Payment $payment): void
    {
        $body = json_encode(['id' => 'evt_'.$payment->id, 'transaction_id' => $payment->provider_transaction_id, 'status' => 'approved']);
        $this->call('POST', '/api/v1/webhooks/payments', [], [], [], $this->transformHeadersToServerVars([
            'X-Fake-Signature' => hash_hmac('sha256', $body, config('app.key')), 'Content-Type' => 'application/json',
        ]), $body)->assertOk();
    }
}
