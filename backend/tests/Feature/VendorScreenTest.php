<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Http\Controllers\VendorScreenController;
use App\Models\NotificationLog;
use App\Models\Order;
use App\Models\Partner;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Écran vendeur par lien signé (24 h) : commandes du jour, boutons de statut,
 * Ouvert / Fermé, plats épuisés ; WhatsApp au vendeur et au client.
 */
class VendorScreenTest extends TestCase
{
    use RefreshDatabase;

    private Partner $maquis;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        $this->maquis = Partner::where('name', 'Maquis démo')->firstOrFail();
    }

    public function test_vendor_gets_a_whatsapp_with_code_dishes_payment_and_direct_link(): void
    {
        $order = $this->placeOnSite();

        $log = NotificationLog::where('template', 'vendor_new_order')->where('notifiable_id', $order->id)->sole();
        $this->assertSame($this->maquis->whatsapp ?: $this->maquis->phone, $log->to);
        $this->assertStringContainsString('A-001', $log->body);
        $this->assertStringContainsString('1× ', $log->body);
        $this->assertStringContainsString('À ENCAISSER sur place', $log->body);
        $this->assertStringContainsString("/p/vendeur/{$this->maquis->id}?commande={$order->id}", $log->body);
        $this->assertStringContainsString('signature=', $log->body);
    }

    public function test_the_screen_needs_a_valid_signed_link_valid_24_hours(): void
    {
        $this->placeOnSite();
        $link = VendorScreenController::link($this->maquis);

        $this->get($link)->assertOk()->assertSee('A-001')->assertSee('À ENCAISSER')->assertSee('OUVERT');
        $this->get("/p/vendeur/{$this->maquis->id}")->assertForbidden();
        // Le lien d'un vendeur n'ouvre pas l'écran d'un autre
        $other = Partner::whereKeyNot($this->maquis->id)->firstOrFail();
        $this->get(str_replace("vendeur/{$this->maquis->id}", "vendeur/{$other->id}", $link))->assertForbidden();

        $this->travel(25)->hours();
        $this->get($link)->assertForbidden();
    }

    public function test_buttons_move_the_order_and_the_customer_is_told_only_when_ready(): void
    {
        $order = $this->placeOnSite();
        $link = VendorScreenController::link($this->maquis, $order);

        $this->post($link, ['action' => 'advance', 'order_id' => $order->id])->assertRedirect($link);
        $this->assertSame(OrderStatus::Preparing, $order->fresh()->status);
        $this->assertSame(0, NotificationLog::where('template', 'order_ready')->count());

        $this->post($link, ['action' => 'advance', 'order_id' => $order->id]);
        $this->assertSame(OrderStatus::Ready, $order->fresh()->status);
        $ready = NotificationLog::where('template', 'order_ready')->sole();
        $this->assertSame('+2290190000001', $ready->to);
        $this->assertStringContainsString('A-001', $ready->body);
        $this->assertStringContainsString("/commandes/{$order->id}", $ready->body);

        $this->post($link, ['action' => 'advance', 'order_id' => $order->id]);
        $this->assertSame(OrderStatus::Delivered, $order->fresh()->status);
        $this->get($link)->assertSee('Récupérée');
    }

    public function test_a_double_tap_does_not_skip_a_step(): void
    {
        $order = $this->placeOnSite();
        $link = VendorScreenController::link($this->maquis, $order);
        $this->get($link)->assertSee('name="to" value="preparing"', false);

        $this->post($link, ['action' => 'advance', 'order_id' => $order->id, 'to' => 'preparing']);
        $this->post($link, ['action' => 'advance', 'order_id' => $order->id, 'to' => 'preparing'])->assertRedirect($link);
        $this->assertSame(OrderStatus::Preparing, $order->fresh()->status);

        $page = \Illuminate\Support\Facades\URL::temporarySignedRoute('partner.order.advance', now()->addDay(), ['order' => $order->id]);
        $this->get($page)->assertOk()->assertSee('name="to" value="ready"', false);
        $this->post($page, ['to' => 'ready'])->assertOk();
        $this->post($page, ['to' => 'ready'])->assertOk();
        $this->assertSame(OrderStatus::Ready, $order->fresh()->status);
    }

    public function test_orders_are_grouped_by_what_the_vendor_has_to_do(): void
    {
        $link = VendorScreenController::link($this->maquis);
        // Aucune commande : le mode d'emploi est ouvert
        $this->get($link)->assertSee('<details class="help"  open >', false)->assertSee('Rien à préparer');

        $order = $this->placeOnSite();
        $this->get($link)
            ->assertSeeInOrder(['<b>1</b>à préparer', '<b>0</b>prêtes', 'À préparer', 'A-001', 'Prêtes, le client arrive', 'Aucune commande prête'], false)
            ->assertDontSee('<details class="help"  open >', false);

        $this->post($link, ['action' => 'advance', 'order_id' => $order->id]);
        $this->post($link, ['action' => 'advance', 'order_id' => $order->id]);
        $this->get($link)->assertSeeInOrder(['<b>0</b>à préparer', '<b>1</b>prêtes', 'Rien à préparer', 'Prêtes, le client arrive', 'A-001'], false);

        $this->post($link, ['action' => 'advance', 'order_id' => $order->id]);
        $this->get($link)->assertSeeInOrder(['Terminées aujourd&#039;hui (1)', 'A-001', 'Récupérée'], false);
    }

    public function test_open_closed_switch_and_sold_out_dishes(): void
    {
        $link = VendorScreenController::link($this->maquis);
        $item = $this->maquis->menuItems()->first();

        $this->post($link, ['action' => 'close']);
        $this->assertFalse($this->maquis->fresh()->is_open);
        $this->get($link)->assertSee('FERMÉ');

        $this->post($link, ['action' => 'item', 'item_id' => $item->id, 'available' => 0]);
        $this->assertFalse($item->fresh()->is_available);

        $this->post($link, ['action' => 'open']);
        $this->post($link, ['action' => 'item', 'item_id' => $item->id, 'available' => 1]);
        $this->assertTrue($this->maquis->fresh()->is_open);
        $this->assertTrue($item->fresh()->is_available);
    }

    public function test_a_vendor_cannot_touch_another_vendors_order_or_dish(): void
    {
        $order = $this->placeOnSite();
        $hotel = Partner::where('name', 'Hôtel démo Pendjari')->firstOrFail();
        $link = VendorScreenController::link($hotel);

        $this->post($link, ['action' => 'advance', 'order_id' => $order->id])->assertNotFound();
        $this->post($link, ['action' => 'item', 'item_id' => $this->maquis->menuItems()->value('id'), 'available' => 0])->assertNotFound();
        $this->assertSame(OrderStatus::PayOnSite, $order->fresh()->status);
    }

    private function placeOnSite(): Order
    {
        Sanctum::actingAs(User::where('phone', '+2290190000001')->first());
        $id = $this->postJson('/api/v1/orders', [
            'partner_id' => $this->maquis->id, 'fulfillment' => 'pickup', 'payment_mode' => 'on_site',
            'items' => [['menu_item_id' => $this->maquis->menuItems()->value('id'), 'quantity' => 1]],
        ])->assertCreated()->json('id');

        return Order::findOrFail($id);
    }
}
