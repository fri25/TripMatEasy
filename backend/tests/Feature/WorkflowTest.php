<?php

namespace Tests\Feature;

use App\Enums\BookingStatus;
use App\Enums\OrderStatus;
use App\Models\Booking;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\Partner;
use App\Models\Payout;
use App\Models\Review;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Parcours de bout en bout : commande payée → suivi par le partenaire,
 * réservation payée → confirmation, mission de groupe, modération d'avis.
 */
class WorkflowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Storage::fake();
    }

    private function approve(array $payment): void
    {
        $body = json_encode(['id' => 'evt_'.$payment['reference'], 'transaction_id' => $payment['provider_transaction_id'], 'status' => 'approved']);
        $this->call('POST', '/api/v1/webhooks/payments', [], [], [], $this->transformHeadersToServerVars([
            'X-Fake-Signature' => hash_hmac('sha256', $body, config('app.key')), 'Content-Type' => 'application/json',
        ]), $body)->assertOk();
    }

    public function test_order_is_paid_then_followed_by_the_partner(): void
    {
        $agent = User::where('phone', '+2290190000001')->first();
        $maquis = Partner::where('slug', 'maquis-demo')->first();
        $dish = MenuItem::where('partner_id', $maquis->id)->first();

        Sanctum::actingAs($agent);
        $order = $this->postJson('/api/v1/orders', ['partner_id' => $maquis->id, 'fulfillment' => 'pickup', 'items' => [['menu_item_id' => $dish->id, 'quantity' => 2]]])->assertCreated()->json();
        $payment = $this->postJson('/api/v1/payments', ['payable_type' => 'order', 'payable_id' => $order['id'], 'method' => 'moov_money', 'phone' => '+2290190000001'])->assertCreated()->json();
        $this->approve($payment);
        $this->assertSame(OrderStatus::Received, Order::find($order['id'])->status);
        $this->assertSame(1, Payout::count());

        Sanctum::actingAs(User::where('phone', '+2290190000003')->first());
        foreach (['preparing', 'ready', 'delivered'] as $step) {
            $this->putJson("/api/v1/partner/orders/{$order['id']}/status", ['status' => $step], ['X-Partner-Id' => $maquis->id])->assertOk()->assertJsonPath('status', $step);
        }
    }

    public function test_partner_confirms_a_paid_booking(): void
    {
        $hotel = Partner::where('slug', 'hotel-demo-pendjari')->first();
        $room = $hotel->roomTypes()->first();
        $booking = Booking::create([
            'user_id' => User::where('phone', '+2290190000001')->value('id'), 'partner_id' => $hotel->id, 'room_type_id' => $room->id,
            'check_in' => today()->addDay(), 'check_out' => today()->addDays(2), 'nights' => 1, 'rooms' => 1,
            'unit_price' => $room->price_per_night, 'total_amount' => $room->price_per_night, 'status' => BookingStatus::Paid,
        ]);

        Sanctum::actingAs(User::where('phone', '+2290190000003')->first());
        $this->postJson("/api/v1/partner/bookings/{$booking->id}/confirm", [], ['X-Partner-Id' => $hotel->id])->assertOk()->assertJsonPath('status', 'confirmed');
        $this->postJson("/api/v1/partner/bookings/{$booking->id}/confirm", [], ['X-Partner-Id' => $hotel->id])->assertStatus(409);
    }

    public function test_group_mission_is_allocated_and_paid_in_one_payment(): void
    {
        Sanctum::actingAs(User::where('phone', '+2290190000002')->first());
        $mission = $this->postJson('/api/v1/structure/missions', [
            'title' => 'Contrôle', 'city' => 'tanguieta', 'start_date' => today()->addDays(5)->toDateString(),
            'end_date' => today()->addDays(7)->toDateString(), 'rooms_count' => 2, 'meal_plans' => ['breakfast'],
            'members' => [['name' => 'A', 'phone' => '+2290191000001'], ['name' => 'B', 'phone' => '+2290191000002']],
        ])->assertCreated()->json();

        $plan = $this->getJson("/api/v1/structure/missions/{$mission['id']}/proposal")->assertOk()->json('plan');
        $allocated = $this->postJson("/api/v1/structure/missions/{$mission['id']}/allocate", ['plan' => $plan])->assertOk()->json();
        $this->assertGreaterThan(0, $allocated['total_amount']);
        $this->assertCount(2, array_filter($allocated['members'], fn ($m) => $m['booking_id']));

        $payment = $this->postJson('/api/v1/payments', ['payable_type' => 'group_booking', 'payable_id' => $mission['id'], 'method' => 'mtn_momo', 'phone' => '+2290190000002'])->assertCreated()->json();
        $this->approve($payment);

        // Un paiement, une part par réservation et par commande de pension
        $this->assertSame(3, Payout::count());
        $this->assertSame($allocated['total_amount'], (int) Payout::sum('gross_amount'));
        $this->assertDatabaseHas('documents', ['type' => 'invoice']);
    }

    public function test_admin_hides_a_review_and_rating_is_recomputed(): void
    {
        $hotel = Partner::where('slug', 'hotel-demo-pendjari')->first();
        $agent = User::where('phone', '+2290190000001')->first();
        $room = $hotel->roomTypes()->first();
        $booking = Booking::create([
            'user_id' => $agent->id, 'partner_id' => $hotel->id, 'room_type_id' => $room->id, 'check_in' => today()->subDays(3),
            'check_out' => today()->subDay(), 'nights' => 2, 'rooms' => 1, 'unit_price' => 1, 'total_amount' => 2, 'status' => BookingStatus::Completed,
        ]);
        Sanctum::actingAs($agent);
        $review = $this->postJson('/api/v1/reviews', ['reviewable_type' => 'booking', 'reviewable_id' => $booking->id, 'rating' => 2])->assertCreated()->json();
        $this->assertSame(1, $hotel->fresh()->reviews_count);

        Sanctum::actingAs(User::where('phone', '+2290190000000')->first());
        $this->putJson("/api/v1/admin/reviews/{$review['id']}", ['status' => 'hidden'])->assertOk();
        $this->assertSame(0, $hotel->fresh()->reviews_count);
        $this->assertSame('hidden', Review::find($review['id'])->status->value);
    }
}
