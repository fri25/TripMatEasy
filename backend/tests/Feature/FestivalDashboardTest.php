<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Models\Partner;
use App\Models\Payment;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Tableau de bord du festival : chiffres par jour (heure du Bénin).
 */
class FestivalDashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_daily_figures_for_orders_amounts_vendors_and_problems(): void
    {
        $this->seed(DatabaseSeeder::class);
        $this->travelTo('2027-01-03 12:00:00');
        $maquis = Partner::where('name', 'Maquis démo')->firstOrFail();
        $item = $maquis->menuItems()->first();

        Sanctum::actingAs(User::where('phone', '+2290190000001')->first());
        $online = $this->postJson('/api/v1/orders', ['partner_id' => $maquis->id, 'items' => [['menu_item_id' => $item->id, 'quantity' => 1]]])->json('id');
        Order::whereKey($online)->update(['status' => OrderStatus::Received]); // payée
        $this->postJson('/api/v1/orders', ['partner_id' => $maquis->id, 'payment_mode' => 'on_site', 'items' => [['menu_item_id' => $item->id, 'quantity' => 2]]]);
        $this->postJson('/api/v1/orders', ['partner_id' => $maquis->id, 'items' => [['menu_item_id' => $item->id, 'quantity' => 1]]]); // jamais payée

        Payment::forceCreate(['reference' => 'PAY-T1', 'payable_type' => 'order', 'payable_id' => $online, 'amount' => 1000, 'currency' => 'XOF', 'method' => 'mtn_momo', 'provider' => 'fake', 'status' => 'declined']);

        Sanctum::actingAs(User::where('phone', '+2290190000000')->first());
        $res = $this->getJson('/api/v1/admin/festival?from=2027-01-02&to=2027-01-04')->assertOk();

        $this->assertCount(3, $res->json('days'));
        $day = $res->json('days.1');
        $this->assertSame('2027-01-03', $day['date']);
        $this->assertSame(2, $day['orders'], 'la commande jamais payée ne compte pas');
        $this->assertSame($item->price + 150, $day['amount_online']);
        $this->assertSame($item->price * 2, $day['amount_on_site']);
        $this->assertSame(150, $day['service_fees']);
        $this->assertSame(1, $day['active_vendors']);
        $this->assertSame(1, $day['failed_payments']);
        $this->assertSame(0, $res->json('days.0.orders'));
        $this->assertSame(2, $res->json('totals.orders'));
        $this->assertSame(2, $res->json('now.orders_in_progress'));
    }

    public function test_admins_only(): void
    {
        $this->seed(DatabaseSeeder::class);
        Sanctum::actingAs(User::where('phone', '+2290190000001')->first());

        $this->getJson('/api/v1/admin/festival')->assertForbidden();
    }
}
