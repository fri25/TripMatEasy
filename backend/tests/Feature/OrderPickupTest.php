<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\NotificationLog;
use App\Models\Order;
use App\Models\Partner;
use App\Models\Payment;
use App\Models\Payout;
use App\Models\Setting;
use App\Models\User;
use App\Services\Orders\OrderService;
use App\Services\Payments\Gateways\FakeGateway;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Commande à emporter : numéro de retrait, paiement en ligne ou sur place, expiration,
 * annulation, changements de statut, paiement tardif.
 */
class OrderPickupTest extends TestCase
{
    use RefreshDatabase;

    private Partner $maquis;

    private User $client;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Storage::fake();
        config(['services.payment_gateway' => 'fake']);
        FakeGateway::reset();
        config(['platform.admin_alert_phone' => '+2290190009999']);

        $this->maquis = Partner::where('name', 'Maquis démo')->firstOrFail();
        $this->client = User::where('phone', '+2290190000001')->firstOrFail();
        Sanctum::actingAs($this->client);
    }

    protected function tearDown(): void
    {
        FakeGateway::reset();
        parent::tearDown();
    }

    public function test_online_order_gets_a_pickup_code_service_fee_and_expiry(): void
    {
        $item = $this->maquis->menuItems()->where('is_available', true)->first();

        $order = $this->order(['items' => [['menu_item_id' => $item->id, 'quantity' => 2]]])->assertCreated()->json();

        $this->assertSame('pending_payment', $order['status']);
        $this->assertSame('online', $order['payment_mode']);
        $this->assertSame('A-001', $order['pickup_code']);
        $this->assertSame(150, $order['service_fee']);
        $this->assertSame($item->price * 2 + 150, $order['total_amount']);
        $this->assertEqualsWithDelta(now()->addMinutes(10)->timestamp, strtotime($order['expires_at']), 5);
        $this->getJson('/api/v1/orders/fees')->assertJson(['service_fee' => 150, 'expiry_minutes' => 10]);
    }

    public function test_pickup_codes_are_unique_per_vendor_and_per_day(): void
    {
        $this->assertSame('A-001', $this->order()->json('pickup_code'));
        $this->assertSame('A-002', $this->order()->json('pickup_code'));

        // Autre vendeur : sa propre série
        $other = Partner::where('name', 'Hôtel démo Pendjari')->firstOrFail();
        $other->update(['type' => 'restaurant']);
        $this->assertSame('A-001', $this->order(['partner_id' => $other->id, 'items' => [['menu_item_id' => $other->menuItems()->value('id'), 'quantity' => 1]]])->json('pickup_code'));

        // Lendemain : la série repart à A-001
        $this->travelTo(now('Africa/Porto-Novo')->addDay()->setTime(9, 0));
        $this->assertSame('A-001', $this->order()->json('pickup_code'));

        // La base refuse un doublon, même écrit à la main
        $first = Order::where('pickup_code', 'A-001')->where('partner_id', $this->maquis->id)->oldest('id')->first();
        $this->expectException(QueryException::class);
        Order::whereKey(Order::where('pickup_code', 'A-002')->value('id'))->update(['pickup_day' => $first->pickup_day->toDateString(), 'pickup_number' => $first->pickup_number]);
    }

    public function test_pickup_code_format_rolls_over_after_999(): void
    {
        $this->assertSame('A-999', OrderService::formatPickupCode(999));
        $this->assertSame('B-001', OrderService::formatPickupCode(1000));
    }

    public function test_pay_on_site_skips_fee_and_expiry_and_alerts_the_vendor_at_once(): void
    {
        $order = $this->order(['payment_mode' => 'on_site'])->assertCreated()->json();

        $this->assertSame('pay_on_site', $order['status']);
        $this->assertSame(0, $order['service_fee']);
        $this->assertNull($order['expires_at']);
        $this->assertTrue(NotificationLog::where('template', 'vendor_new_order')->where('notifiable_id', $order['id'])->exists());

        // Pas de paiement en ligne sur une commande « sur place »
        $this->pay($order['id'])->assertStatus(409);
    }

    public function test_at_most_two_pay_on_site_orders_in_progress_per_phone(): void
    {
        $this->order(['payment_mode' => 'on_site'])->assertCreated();
        $second = $this->order(['payment_mode' => 'on_site'])->assertCreated()->json('id');

        $this->order(['payment_mode' => 'on_site'])->assertUnprocessable()->assertJsonValidationErrors('payment_mode');

        // Une commande récupérée libère une place
        Order::whereKey($second)->update(['status' => OrderStatus::Delivered]);
        $this->order(['payment_mode' => 'on_site'])->assertCreated();
    }

    public function test_closed_vendor_or_sold_out_dish_is_refused(): void
    {
        $item = $this->maquis->menuItems()->first();
        $item->update(['is_available' => false]);
        $this->order(['items' => [['menu_item_id' => $item->id, 'quantity' => 1]]])->assertUnprocessable();

        $this->maquis->update(['is_open' => false]);
        $this->order()->assertUnprocessable()->assertJsonValidationErrors('partner_id');
    }

    public function test_unpaid_order_expires_and_can_no_longer_be_paid(): void
    {
        $id = $this->order()->json('id');

        $this->travel(11)->minutes();
        // Même avant la tâche planifiée, le paiement est refusé
        $this->pay($id)->assertStatus(409);

        $this->assertSame(1, app(OrderService::class)->expireUnpaid());
        $order = Order::find($id);
        $this->assertSame(OrderStatus::Cancelled, $order->status);
        $this->assertSame(Order::EXPIRY_REASON, $order->cancellation_reason);
    }

    public function test_expiry_delay_is_an_admin_setting(): void
    {
        Setting::put('order_expiry_minutes', 20);
        $id = $this->order()->json('id');

        $this->travel(15)->minutes();
        $this->assertSame(0, app(OrderService::class)->expireUnpaid());
        $this->assertSame(OrderStatus::PendingPayment, Order::find($id)->status);
    }

    public function test_late_payment_on_an_expired_order_is_to_refund_and_never_confirms(): void
    {
        $id = $this->order()->json('id');
        $payment = Payment::findOrFail($this->pay($id)->assertCreated()->json('id'));

        $this->travel(11)->minutes();
        app(OrderService::class)->expireUnpaid();

        $this->approve($payment);

        $payment->refresh();
        $this->assertSame(PaymentStatus::Approved, $payment->status);
        $this->assertNotNull($payment->refund_required_at, 'à rembourser');
        $this->assertSame(OrderStatus::Cancelled, Order::find($id)->status, 'jamais confirmée');
        $this->assertSame(0, Payout::count(), 'aucun reversement');
        $this->assertTrue(NotificationLog::where('template', 'admin_alert')->where('body', 'like', '%REMBOURSER%')->exists(), 'admin alerté');
    }

    public function test_late_payment_before_the_scheduler_ran_is_also_refused(): void
    {
        $id = $this->order()->json('id');
        $payment = Payment::findOrFail($this->pay($id)->json('id'));

        $this->travel(11)->minutes(); // délai dépassé, tâche planifiée pas encore passée
        $this->approve($payment);

        $this->assertNotNull($payment->fresh()->refund_required_at);
        $this->assertSame(OrderStatus::Cancelled, Order::find($id)->status);
        $this->assertSame(0, Payout::count());
    }

    public function test_paid_order_and_status_changes_up_to_picked_up(): void
    {
        $id = $this->order()->json('id');
        $this->approve(Payment::findOrFail($this->pay($id)->json('id')));
        $this->assertSame(OrderStatus::Received, Order::find($id)->status);
        $this->assertSame('Payée', Order::find($id)->status_label);

        Sanctum::actingAs(User::where('phone', '+2290190000003')->first()); // le vendeur
        $this->putJson("/api/v1/partner/orders/$id/status", ['status' => 'preparing'], ['X-Partner-Id' => $this->maquis->id])->assertOk();
        $this->putJson("/api/v1/partner/orders/$id/status", ['status' => 'ready'], ['X-Partner-Id' => $this->maquis->id])->assertOk();
        $this->assertNotNull(Order::find($id)->ready_at);
        $this->putJson("/api/v1/partner/orders/$id/status", ['status' => 'delivered'], ['X-Partner-Id' => $this->maquis->id])->assertOk();

        $order = Order::find($id);
        $this->assertSame(OrderStatus::Delivered, $order->status);
        $this->assertSame('Récupérée', $order->status_label);
        $this->assertNotNull($order->picked_up_at);
        // Retour en arrière impossible
        $this->putJson("/api/v1/partner/orders/$id/status", ['status' => 'preparing'], ['X-Partner-Id' => $this->maquis->id])->assertStatus(409);
    }

    public function test_customer_can_cancel_before_preparation_only(): void
    {
        // Non payée : annulée simplement
        $unpaid = $this->order()->json('id');
        $this->postJson("/api/v1/orders/$unpaid/cancel")->assertOk()->assertJsonPath('status', 'cancelled');

        // Payée en ligne : annulée et paiement à rembourser, sans reversement
        $paid = $this->order()->json('id');
        $payment = Payment::findOrFail($this->pay($paid)->json('id'));
        $this->approve($payment);
        $this->postJson("/api/v1/orders/$paid/cancel")->assertOk();
        $this->assertNotNull($payment->fresh()->refund_required_at);
        $this->assertSame(0, Payout::whereIn('status', ['pending', 'processing', 'sent'])->count());

        // En préparation : trop tard
        $cooking = $this->order(['payment_mode' => 'on_site'])->json('id');
        Order::whereKey($cooking)->update(['status' => OrderStatus::Preparing]);
        $this->postJson("/api/v1/orders/$cooking/cancel")->assertStatus(409);

        // Commande d'un autre client : introuvable
        Sanctum::actingAs(User::where('phone', '+2290190000002')->first());
        $this->postJson("/api/v1/orders/$cooking/cancel")->assertNotFound();
    }

    private function order(array $override = []): TestResponse
    {
        return $this->postJson('/api/v1/orders', array_merge([
            'partner_id' => $this->maquis->id,
            'fulfillment' => 'pickup',
            'items' => [['menu_item_id' => $this->maquis->menuItems()->where('is_available', true)->value('id'), 'quantity' => 1]],
        ], $override));
    }

    private function pay(int $orderId): TestResponse
    {
        return $this->postJson('/api/v1/payments', ['payable_type' => 'order', 'payable_id' => $orderId, 'method' => 'mtn_momo', 'phone' => '+2290190000001']);
    }

    /** Webhook signé « approved », confirmé par la relecture chez l'agrégateur. */
    private function approve(Payment $payment): void
    {
        FakeGateway::setTransaction($payment->provider_transaction_id, PaymentStatus::Approved, (int) $payment->amount);
        $body = json_encode(['id' => 'evt_'.$payment->id, 'type' => 'transaction.approved', 'transaction_id' => $payment->provider_transaction_id, 'status' => 'approved', 'fee' => 0]);
        $this->call('POST', '/api/v1/webhooks/payments', [], [], [],
            $this->transformHeadersToServerVars(['X-Fake-Signature' => hash_hmac('sha256', $body, config('app.key')), 'Content-Type' => 'application/json']), $body)
            ->assertOk();
    }
}
