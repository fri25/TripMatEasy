<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Models\Partner;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Paiement en ligne fermé par l'admin : tout se paie au vendeur. */
class OnSiteOnlyTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $agent;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        $this->admin = User::where('phone', '+2290190000000')->first();
        $this->agent = User::where('phone', '+2290190000001')->first();
        $this->online(false);
    }

    private function online(bool $open): void
    {
        Sanctum::actingAs($this->admin);
        $this->putJson('/api/v1/admin/settings', ['online_payment' => $open])->assertOk()->assertJsonPath('online_payment', $open);
        Sanctum::actingAs($this->agent);
    }

    private function order(array $with = [])
    {
        $eatery = Partner::active()->eateries()->has('menuItems')->firstOrFail();
        $eatery->update(['is_open' => true]);

        return $this->postJson('/api/v1/orders', $with + ['partner_id' => $eatery->id, 'items' => [['menu_item_id' => $eatery->menuItems()->where('is_available', true)->value('id'), 'quantity' => 1]]]);
    }

    public function test_orders_are_paid_to_the_seller_without_fee(): void
    {
        $this->getJson('/api/v1/payment-options')->assertExactJson(['online' => false]);
        $this->getJson('/api/v1/payment-methods')->assertExactJson([]);

        $this->order()->assertCreated();
        $order = Order::latest('id')->first();
        $this->assertSame(OrderStatus::PayOnSite, $order->status);
        $this->assertSame((int) $order->subtotal, (int) $order->total_amount);

        $this->order(['payment_mode' => 'online'])->assertJsonValidationErrors('payment_mode');
        $this->postJson('/api/v1/payments', ['payable_type' => 'order', 'payable_id' => $order->id, 'method' => 'mtn_momo', 'phone' => '+2290191112233'])->assertJsonValidationErrors('method');
    }

    public function test_one_order_stays_possible_even_if_pay_on_site_is_set_to_zero(): void
    {
        Sanctum::actingAs($this->admin);
        $this->putJson('/api/v1/admin/settings', ['max_pay_on_site_orders' => 0])->assertOk();
        Sanctum::actingAs($this->agent);

        $this->order()->assertCreated();
        $this->order()->assertJsonValidationErrors('payment_mode');
    }

    public function test_rooms_are_not_booked_online_until_the_admin_reopens_payment(): void
    {
        $room = Partner::active()->hotels()->has('roomTypes')->firstOrFail()->roomTypes()->first();
        $book = fn () => $this->postJson('/api/v1/bookings', ['room_type_id' => $room->id, 'check_in' => today()->addDay()->toDateString(), 'check_out' => today()->addDays(2)->toDateString()]);

        $book()->assertConflict();
        $this->online(true);
        $book()->assertCreated();
    }
}
