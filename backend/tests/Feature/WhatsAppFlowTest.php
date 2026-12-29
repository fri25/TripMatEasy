<?php

namespace Tests\Feature;

use App\Enums\BookingStatus;
use App\Enums\OrderStatus;
use App\Enums\FulfillmentMode;
use App\Models\Booking;
use App\Models\MenuItem;
use App\Models\NotificationLog;
use App\Models\Order;
use App\Models\Partner;
use App\Models\User;
use App\Services\Notifications\NotificationService;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Chaque nouvelle réservation / commande arrive sur le WhatsApp du partenaire,
 * qui la confirme d'un bouton, d'un « OK » ou via le lien signé.
 */
class WhatsAppFlowTest extends TestCase
{
    use RefreshDatabase;

    private Partner $hotel;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Storage::fake();
        config(['services.whatsapp.app_secret' => 'test-secret', 'services.whatsapp.verify_token' => 'verify-me']);
        $this->hotel = Partner::where('slug', 'hotel-demo-pendjari')->first();
    }

    private function paidBooking(): Booking
    {
        $room = $this->hotel->roomTypes()->first();

        return Booking::create([
            'user_id' => User::where('phone', '+2290190000001')->value('id'), 'partner_id' => $this->hotel->id, 'room_type_id' => $room->id,
            'check_in' => today()->addDay(), 'check_out' => today()->addDays(3), 'nights' => 2, 'rooms' => 1, 'guest_name' => 'Agent démo',
            'guest_phone' => '+2290190000001', 'unit_price' => $room->price_per_night, 'total_amount' => $room->price_per_night * 2, 'status' => BookingStatus::Paid,
        ]);
    }

    private function whatsapp(array $message): \Illuminate\Testing\TestResponse
    {
        $body = json_encode(['object' => 'whatsapp_business_account', 'entry' => [['changes' => [['value' => ['messages' => [$message + ['id' => 'wamid.'.uniqid()]]]]]]]]);

        return $this->call('POST', '/api/v1/webhooks/whatsapp', [], [], [], $this->transformHeadersToServerVars([
            'X-Hub-Signature-256' => 'sha256='.hash_hmac('sha256', $body, 'test-secret'), 'Content-Type' => 'application/json',
        ]), $body);
    }

    public function test_paid_booking_reaches_partner_whatsapp_with_button_and_signed_link(): void
    {
        $agent = User::where('phone', '+2290190000001')->first();
        Sanctum::actingAs($agent);
        $booking = $this->postJson('/api/v1/bookings', ['room_type_id' => $this->hotel->roomTypes()->first()->id, 'check_in' => today()->addDay()->toDateString(), 'check_out' => today()->addDays(2)->toDateString()])->json();
        $payment = $this->postJson('/api/v1/payments', ['payable_type' => 'booking', 'payable_id' => $booking['id'], 'method' => 'mtn_momo', 'phone' => '+2290190000001'])->json();
        $body = json_encode(['id' => 'evt_wa', 'transaction_id' => $payment['provider_transaction_id'], 'status' => 'approved']);
        $this->call('POST', '/api/v1/webhooks/payments', [], [], [], $this->transformHeadersToServerVars(['X-Fake-Signature' => hash_hmac('sha256', $body, config('app.key')), 'Content-Type' => 'application/json']), $body)->assertOk();

        $log = NotificationLog::where('template', 'partner_new_booking')->sole();
        $this->assertSame('whatsapp', $log->channel->value);
        $this->assertSame($this->hotel->whatsapp, $log->to);
        $this->assertStringContainsString('/p/reservation/'.$booking['id'].'?expires=', $log->body);
        $this->assertStringContainsString('signature=', $log->body);
    }

    public function test_whatsapp_button_confirms_booking(): void
    {
        $b = $this->paidBooking();
        $this->whatsapp(['from' => '22990000003', 'type' => 'button', 'button' => ['payload' => "booking.confirm:{$b->id}", 'text' => 'Confirmer']])->assertOk();

        $this->assertSame(BookingStatus::Confirmed, $b->fresh()->status);
        $this->assertTrue(NotificationLog::where('template', 'booking_confirmed')->where('to', '+2290190000001')->exists());
        $this->assertTrue(NotificationLog::where('template', 'reply')->where('body', 'like', '%confirmée%')->exists());
    }

    public function test_reply_ok_confirms_the_only_pending_booking(): void
    {
        $b = $this->paidBooking();
        $this->whatsapp(['from' => '22990000003', 'type' => 'text', 'text' => ['body' => 'Ok']])->assertOk();
        $this->assertSame(BookingStatus::Confirmed, $b->fresh()->status);
    }

    public function test_unknown_sender_or_bad_signature_changes_nothing(): void
    {
        $b = $this->paidBooking();
        $this->whatsapp(['from' => '22999999999', 'type' => 'button', 'button' => ['payload' => "booking.confirm:{$b->id}"]])->assertOk();
        $this->assertSame(BookingStatus::Paid, $b->fresh()->status);

        $this->call('POST', '/api/v1/webhooks/whatsapp', [], [], [], $this->transformHeadersToServerVars(['X-Hub-Signature-256' => 'sha256=bad', 'Content-Type' => 'application/json']), '{}')->assertUnauthorized();
    }

    public function test_meta_url_verification(): void
    {
        $this->get('/api/v1/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=42')->assertOk()->assertSeeText('42');
        $this->get('/api/v1/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=nope&hub.challenge=42')->assertForbidden();
    }

    public function test_signed_link_shows_page_then_confirms_on_post_only(): void
    {
        $b = $this->paidBooking();
        $url = \Illuminate\Support\Facades\URL::temporarySignedRoute('partner.booking.confirm', now()->addDay(), ['booking' => $b->id]);

        $this->get($url)->assertOk()->assertSee('Confirmer la réservation');
        $this->assertSame(BookingStatus::Paid, $b->fresh()->status); // un aperçu de lien ne confirme pas

        $this->post($url)->assertOk()->assertSee('Réservation confirmée');
        $this->assertSame(BookingStatus::Confirmed, $b->fresh()->status);

        $this->post(str_replace('signature=', 'signature=x', $url))->assertForbidden();
    }

    public function test_order_advances_from_whatsapp(): void
    {
        $maquis = Partner::where('slug', 'maquis-demo')->first();
        $dish = MenuItem::where('partner_id', $maquis->id)->first();
        $order = Order::create(['user_id' => User::where('phone', '+2290190000001')->value('id'), 'partner_id' => $maquis->id, 'fulfillment' => FulfillmentMode::Pickup, 'subtotal' => $dish->price, 'total_amount' => $dish->price, 'status' => OrderStatus::Received]);

        $this->whatsapp(['from' => '22990000003', 'type' => 'interactive', 'interactive' => ['button_reply' => ['id' => "order.advance:{$order->id}"]]])->assertOk();
        $this->assertSame(OrderStatus::Preparing, $order->fresh()->status);
    }

    public function test_pressing_the_preparing_button_twice_does_not_mark_the_order_ready(): void
    {
        $maquis = Partner::where('slug', 'maquis-demo')->first();
        $order = Order::create(['user_id' => User::where('phone', '+2290190000001')->value('id'), 'partner_id' => $maquis->id, 'fulfillment' => FulfillmentMode::Pickup, 'subtotal' => 1000, 'total_amount' => 1000, 'status' => OrderStatus::Received]);

        foreach ([1, 2] as $tap) {
            $this->whatsapp(['from' => '22990000003', 'type' => 'button', 'button' => ['payload' => "order.advance:{$order->id}:preparing"]])->assertOk();
        }
        $this->assertSame(OrderStatus::Preparing, $order->fresh()->status);
    }

    public function test_webhook_check_needs_a_configured_token_and_never_returns_html(): void
    {
        $url = '/api/v1/webhooks/whatsapp?hub.mode=subscribe&hub.challenge='.urlencode('<script>1</script>').'&hub.verify_token=';

        $ok = $this->get($url.'verify-me')->assertOk();
        $this->assertStringStartsWith('text/plain', $ok->headers->get('Content-Type'));
        $this->get($url.'autre')->assertForbidden();

        config(['services.whatsapp.verify_token' => null]);
        $this->get($url)->assertForbidden();
    }

    public function test_group_mission_sends_one_message_per_hotel(): void
    {
        Sanctum::actingAs(User::where('phone', '+2290190000002')->first());
        $mission = $this->postJson('/api/v1/structure/missions', [
            'title' => 'Inspection', 'city' => 'tanguieta', 'start_date' => today()->addDays(3)->toDateString(), 'end_date' => today()->addDays(4)->toDateString(),
            'rooms_count' => 3, 'members' => [['name' => 'A', 'phone' => '+2290191000001'], ['name' => 'B', 'phone' => '+2290191000002'], ['name' => 'C', 'phone' => '+2290191000003']],
        ])->json();
        $plan = $this->getJson("/api/v1/structure/missions/{$mission['id']}/proposal")->json('plan');
        $this->postJson("/api/v1/structure/missions/{$mission['id']}/allocate", ['plan' => $plan])->assertOk();
        $payment = $this->postJson('/api/v1/payments', ['payable_type' => 'group_booking', 'payable_id' => $mission['id'], 'method' => 'mtn_momo', 'phone' => '+2290190000002'])->json();
        $body = json_encode(['id' => 'evt_grp', 'transaction_id' => $payment['provider_transaction_id'], 'status' => 'approved']);
        $this->call('POST', '/api/v1/webhooks/payments', [], [], [], $this->transformHeadersToServerVars(['X-Fake-Signature' => hash_hmac('sha256', $body, config('app.key')), 'Content-Type' => 'application/json']), $body)->assertOk();

        $this->assertSame(1, NotificationLog::where('template', 'partner_new_group')->count());
        $this->assertSame(0, NotificationLog::where('template', 'partner_new_booking')->count());
        $this->assertSame(3, NotificationLog::where('template', 'group_member_allocated')->count());

        $this->whatsapp(['from' => '22990000003', 'type' => 'button', 'button' => ['payload' => "group.confirm:{$mission['id']}:{$this->hotel->id}"]])->assertOk();
        $this->assertSame(3, Booking::where('group_booking_id', $mission['id'])->where('status', 'confirmed')->count());
    }

    public function test_whatsapp_failure_falls_back_to_sms(): void
    {
        $this->app->forgetInstance(NotificationService::class);
        $this->app->singleton(NotificationService::class, fn () => new NotificationService(
            new class implements \App\Services\Notifications\Channels\MessageChannel {
                public function send(string $to, \App\Services\Notifications\Message $m): ?string { throw new \RuntimeException('WhatsApp indisponible'); }
            },
            new \App\Services\Notifications\Channels\LogChannel('SMS'),
        ));
        app(NotificationService::class)->partnerNewBooking($this->paidBooking());

        $this->assertSame(['failed', 'sent'], NotificationLog::where('template', 'partner_new_booking')->orderBy('id')->pluck('status')->all());
        $this->assertSame('sms', NotificationLog::where('status', 'sent')->latest('id')->value('channel')->value);
    }
}
