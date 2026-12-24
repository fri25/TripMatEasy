<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\PayoutStatus;
use App\Jobs\ProcessPayout;
use App\Models\Order;
use App\Models\Partner;
use App\Models\Payment;
use App\Models\Payout;
use App\Models\Setting;
use App\Models\User;
use App\Services\Partners\PartnerActionService;
use App\Services\Payments\Gateways\FakeGateway;
use App\Services\Payments\PayoutRelease;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Frais de service et reversement des commandes à emporter.
 */
class OrderPayoutTest extends TestCase
{
    use RefreshDatabase;

    private Partner $maquis;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Storage::fake();
        config(['services.payment_gateway' => 'fake']);
        FakeGateway::reset();
        $this->maquis = Partner::where('name', 'Maquis démo')->firstOrFail();
        Sanctum::actingAs(User::where('phone', '+2290190000001')->first());
    }

    protected function tearDown(): void
    {
        FakeGateway::reset();
        parent::tearDown();
    }

    public function test_service_fee_is_paid_by_the_customer_but_never_paid_out_and_commission_can_be_zero(): void
    {
        Setting::put('commission_rate', 0); // festival : 0 %
        [$order, $payment] = $this->paidOrder();

        $this->assertSame((int) $order->subtotal + 150, (int) $payment->amount, 'le client paie les frais');
        $payout = Payout::sole();
        $this->assertSame((int) $order->subtotal, (int) $payout->gross_amount, 'frais exclus de la part du vendeur');
        $this->assertSame(0, (int) $payout->commission_amount);
        $this->assertSame((int) $order->subtotal, (int) $payout->net_amount);
        $this->assertSame(PayoutStatus::OnHold, $payout->status, 'attend le retrait');
    }

    public function test_vendor_commission_overrides_the_global_rate(): void
    {
        Setting::put('commission_rate', 10);
        Sanctum::actingAs(User::where('phone', '+2290190000000')->first());
        $this->putJson("/api/v1/admin/partners/{$this->maquis->id}/commission", ['commission_rate' => 0])->assertOk();
        Sanctum::actingAs(User::where('phone', '+2290190000001')->first());

        $this->paidOrder();

        $this->assertSame(0, (int) Payout::sole()->commission_amount);
    }

    public function test_payout_leaves_when_the_order_is_picked_up(): void
    {
        Queue::fake([ProcessPayout::class]);
        [$order] = $this->paidOrder();

        $this->advance($order, 3); // préparation, prête, récupérée

        $this->assertSame(PayoutStatus::Pending, Payout::sole()->status);
        Queue::assertPushed(ProcessPayout::class, 1);
    }

    public function test_payout_leaves_automatically_x_hours_after_ready(): void
    {
        Queue::fake([ProcessPayout::class]);
        Setting::put('payout_after_ready_hours', 2);
        [$order] = $this->paidOrder();
        $this->advance($order, 2); // prête, pas « récupérée »

        $this->travel(1)->hours();
        app(PayoutRelease::class)->runScheduled();
        $this->assertSame(PayoutStatus::OnHold, Payout::sole()->status);

        $this->travel(61)->minutes();
        app(PayoutRelease::class)->runScheduled();
        $this->assertSame(PayoutStatus::Pending, Payout::sole()->status);

        // Relancer la tâche ou marquer « récupérée » ensuite ne reverse pas une 2e fois
        app(PayoutRelease::class)->runScheduled();
        $this->advance($order->fresh(), 1);
        Queue::assertPushed(ProcessPayout::class, 1);
        $this->assertSame(1, Payout::count());
    }

    public function test_no_payout_on_a_cancelled_order(): void
    {
        Queue::fake([ProcessPayout::class]);
        [$order, $payment] = $this->paidOrder();

        $this->postJson("/api/v1/orders/{$order->id}/cancel")->assertOk();
        app(PayoutRelease::class)->runScheduled();

        $this->assertSame(PayoutStatus::Cancelled, Payout::sole()->status);
        $this->assertNotNull($payment->fresh()->refund_required_at);
        Queue::assertNotPushed(ProcessPayout::class);
    }

    public function test_the_same_webhook_twice_creates_a_single_payout(): void
    {
        [, $payment] = $this->paidOrder();
        $this->approve($payment); // le même évènement renvoyé par l'agrégateur

        $this->assertSame(1, Payout::count());
    }

    public function test_pay_on_site_orders_have_no_fee_and_no_payout(): void
    {
        $id = $this->postJson('/api/v1/orders', [
            'partner_id' => $this->maquis->id, 'payment_mode' => 'on_site',
            'items' => [['menu_item_id' => $this->maquis->menuItems()->value('id'), 'quantity' => 1]],
        ])->json('id');

        $this->advance(Order::find($id), 3);

        $this->assertSame(0, (int) Order::find($id)->service_fee);
        $this->assertSame(0, Payout::count(), 'argent encaissé directement par le vendeur');
    }

    public function test_admin_can_set_the_festival_settings(): void
    {
        Sanctum::actingAs(User::where('phone', '+2290190000000')->first());

        $this->putJson('/api/v1/admin/settings', ['service_fee' => 200, 'order_expiry_minutes' => 15, 'payout_after_ready_hours' => 3, 'max_pay_on_site_orders' => 1])
            ->assertOk()->assertJson(['service_fee' => 200, 'order_expiry_minutes' => 15, 'payout_after_ready_hours' => 3, 'max_pay_on_site_orders' => 1]);

        $this->getJson('/api/v1/orders/fees')->assertJson(['service_fee' => 200, 'expiry_minutes' => 15]);
    }

    /** @return array{0: Order, 1: Payment} */
    private function paidOrder(): array
    {
        $id = $this->postJson('/api/v1/orders', [
            'partner_id' => $this->maquis->id, 'fulfillment' => 'pickup',
            'items' => [['menu_item_id' => $this->maquis->menuItems()->value('id'), 'quantity' => 2]],
        ])->assertCreated()->json('id');
        $payment = Payment::findOrFail($this->postJson('/api/v1/payments', [
            'payable_type' => 'order', 'payable_id' => $id, 'method' => 'mtn_momo', 'phone' => '+2290190000001',
        ])->assertCreated()->json('id'));
        $this->approve($payment);
        $this->assertSame(OrderStatus::Received, Order::find($id)->status);

        return [Order::find($id), $payment->fresh()];
    }

    private function approve(Payment $payment): void
    {
        FakeGateway::setTransaction($payment->provider_transaction_id, PaymentStatus::Approved, (int) $payment->amount);
        $body = json_encode(['id' => 'evt_'.$payment->id, 'type' => 'transaction.approved', 'transaction_id' => $payment->provider_transaction_id, 'status' => 'approved', 'fee' => 0]);
        $this->call('POST', '/api/v1/webhooks/payments', [], [], [],
            $this->transformHeadersToServerVars(['X-Fake-Signature' => hash_hmac('sha256', $body, config('app.key')), 'Content-Type' => 'application/json']), $body)
            ->assertOk();
    }

    private function advance(Order $order, int $steps): void
    {
        for ($i = 0; $i < $steps; $i++) {
            app(PartnerActionService::class)->advanceOrder($order->fresh());
        }
    }
}
