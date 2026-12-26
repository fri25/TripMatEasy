<?php

namespace Tests\Feature;

use App\Enums\BookingStatus;
use App\Enums\PaymentStatus;
use App\Enums\PayoutStatus;
use App\Jobs\ProcessPayout;
use App\Mail\AdminAlert;
use App\Models\Booking;
use App\Models\NotificationLog;
use App\Models\Partner;
use App\Models\Payment;
use App\Models\Payout;
use App\Models\RoomType;
use App\Models\User;
use App\Services\Payments\Gateways\FakeGateway;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Laravel\Sanctum\Sanctum;
use RuntimeException;
use Tests\TestCase;

/**
 * Tâche 8 : alertes admin (paiement échoué, reversement en échec, à rembourser) par
 * WhatsApp/SMS et e-mail, et bloc « À traiter » du tableau de bord.
 */
class AdminAlertsTest extends TestCase
{
    use RefreshDatabase;

    private const ADMIN_PHONE = '+2290196000000';

    private User $agent;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Storage::fake();
        Mail::fake();
        config(['services.payment_gateway' => 'fake', 'platform.admin_alert_phone' => self::ADMIN_PHONE, 'platform.admin_alert_email' => 'ops@example.test']);
        FakeGateway::reset();
        $this->agent = User::where('phone', '+2290190000001')->firstOrFail();
        $this->admin = User::where('phone', '+2290190000000')->firstOrFail();
    }

    protected function tearDown(): void
    {
        FakeGateway::reset();
        parent::tearDown();
    }

    public function test_a_failed_payment_alerts_the_admin_by_whatsapp_and_email_but_not_for_every_failure(): void
    {
        $this->decline($this->pay($this->book()));

        $this->assertSame(1, $this->adminMessages());
        Mail::assertQueued(AdminAlert::class, fn (AdminAlert $m) => $m->hasTo('ops@example.test') && str_contains($m->alert, 'Paiement échoué'));

        // Rafale d'échecs : regroupés, une alerte au plus toutes les 10 minutes
        $this->decline($this->pay($this->book(days: 10)));
        $this->decline($this->pay($this->book(days: 20)));
        $this->assertSame(1, $this->adminMessages());

        $this->travel(11)->minutes();
        $this->decline($this->pay($this->book(days: 30)));
        $this->assertSame(2, $this->adminMessages());
        $this->assertStringContainsString('paiement(s) échoué(s) sur la dernière heure', NotificationLog::where('to', self::ADMIN_PHONE)->latest('id')->value('body'));
    }

    public function test_when_the_gateway_is_down_the_client_gets_a_clear_message_and_the_admin_is_alerted(): void
    {
        $booking = $this->book();
        FakeGateway::$unreachable = true;

        $this->pay($booking, expectCreated: false)->assertStatus(503)
            ->assertJsonPath('message', 'Le paiement Mobile Money est momentanément indisponible. Réessayez dans quelques minutes.');

        $this->assertSame(PaymentStatus::Failed, Payment::sole()->status);
        $this->assertSame(1, $this->adminMessages());
        $this->assertStringContainsString('ne répond pas', NotificationLog::where('to', self::ADMIN_PHONE)->value('body'));

        // Les échecs techniques ne consomment pas les essais du client
        $this->pay($booking, expectCreated: false)->assertStatus(503);
        $this->pay($booking, expectCreated: false)->assertStatus(503);
        FakeGateway::$unreachable = false;
        $this->assertInstanceOf(Payment::class, $this->pay($booking));
    }

    public function test_a_payout_failing_after_all_retries_alerts_the_admin(): void
    {
        $booking = $this->book();
        $payout = Payout::forceCreate([
            'payment_id' => $this->approve($this->pay($booking))->id, 'partner_id' => $booking->partner_id,
            'gross_amount' => 1000, 'commission_rate' => 10, 'commission_amount' => 100, 'net_amount' => 900,
            'payout_phone' => '+2290190000003', 'payout_method' => 'mtn_momo', 'idempotency_key' => 'test-failed', 'status' => 'pending',
        ]);

        (new ProcessPayout($payout->id))->failed(new RuntimeException('Numéro inconnu chez l\'opérateur'));

        $this->assertSame(PayoutStatus::Failed, $payout->fresh()->status);
        Mail::assertQueued(AdminAlert::class, fn (AdminAlert $m) => str_contains($m->alert, 'Échec du reversement test-failed'));
    }

    public function test_the_todo_block_groups_what_needs_the_admin_and_a_refund_can_be_closed(): void
    {
        // Paiement tardif sans chambre libre → à rembourser
        RoomType::where('name', 'Chambre climatisée')->update(['quantity' => 1]);
        $late = $this->book();
        $latePayment = $this->pay($late);
        $this->travel(11)->minutes();
        $this->approve($this->pay($this->book(user: User::create(['phone' => '+2290190000011', 'name' => 'Autre']))));
        $this->approve($latePayment);
        // Paiement refusé, litige, reversement en échec
        $this->decline($this->pay($this->book(days: 40)));
        $disputed = Booking::where('status', BookingStatus::Paid)->firstOrFail();
        $disputed->update(['disputed_at' => now(), 'dispute_reason' => 'Chambre sale']);
        Payout::query()->first()->update(['status' => PayoutStatus::Failed, 'last_error' => 'Numéro invalide']);
        Partner::where('name', 'Maquis démo')->update(['payout_phone' => '']);

        Sanctum::actingAs($this->agent);
        $this->getJson('/api/v1/admin/todo')->assertForbidden();

        Sanctum::actingAs($this->admin);
        $todo = $this->getJson('/api/v1/admin/todo')->assertOk()->json();
        $groups = collect($todo['groups'])->keyBy('key');

        $this->assertSame($latePayment->reference, $groups['refunds']['items'][0]['reference']);
        $this->assertSame($late->reference, $groups['refunds']['items'][0]['about']);
        $this->assertSame('Numéro invalide', $groups['failed_payouts']['items'][0]['error']);
        $this->assertSame('Chambre sale', $groups['disputes']['items'][0]['reason']);
        $this->assertSame(1, $groups['failed_payments']['count']);
        $this->assertSame('Maquis démo', $groups['partners_without_payout']['items'][0]['name']);
        $this->assertSame('critical', $groups['refunds']['severity']);
        $this->assertSame($todo['total'], collect($todo['groups'])->where('severity', '!=', 'info')->sum('count'), 'les infos ne comptent pas dans le total');

        $this->putJson("/api/v1/admin/payments/{$latePayment->id}/refunded", [])->assertUnprocessable();
        $this->putJson("/api/v1/admin/payments/{$latePayment->id}/refunded", ['note' => 'Renvoyé par MoMo le 03/01'])->assertOk();
        $this->assertSame(PaymentStatus::Refunded, $latePayment->fresh()->status);
        $this->assertSame(BookingStatus::Refunded, $late->fresh()->status);
        $this->putJson("/api/v1/admin/payments/{$latePayment->id}/refunded", ['note' => 'encore'])->assertStatus(409);

        $after = collect($this->getJson('/api/v1/admin/todo')->json('groups'))->keyBy('key');
        $this->assertFalse($after->has('refunds'), 'le remboursement fait sort de la liste');
    }

    public function test_the_todo_block_lists_several_refunds_at_once(): void
    {
        // À partir de deux paiements, Laravel refuse de charger la réservation de chacun séparément
        $bookings = [$this->book(), $this->book(days: 10)];
        foreach ($bookings as $booking) {
            $this->pay($booking)->update(['refund_required_at' => now(), 'refund_reason' => 'Plus de chambre']);
        }

        Sanctum::actingAs($this->admin);
        $refunds = collect($this->getJson('/api/v1/admin/todo')->assertOk()->json('groups'))->firstWhere('key', 'refunds');

        $this->assertSame(2, $refunds['count']);
        $this->assertEqualsCanonicalizing(array_column($bookings, 'reference'), array_column($refunds['items'], 'about'));
    }

    private function adminMessages(): int
    {
        return NotificationLog::where('to', self::ADMIN_PHONE)->where('template', 'admin_alert')->count();
    }

    private function book(int $days = 3, ?User $user = null): Booking
    {
        Sanctum::actingAs($user ?? $this->agent);

        return Booking::find($this->postJson('/api/v1/bookings', [
            'room_type_id' => RoomType::where('name', 'Chambre climatisée')->value('id'),
            'check_in' => today()->addDays($days)->toDateString(), 'check_out' => today()->addDays($days + 1)->toDateString(),
        ])->assertCreated()->json('id'));
    }

    private function pay(Booking $booking, bool $expectCreated = true): Payment|TestResponse
    {
        Sanctum::actingAs($booking->user);
        $response = $this->postJson('/api/v1/payments', [
            'payable_type' => 'booking', 'payable_id' => $booking->id, 'method' => 'mtn_momo', 'phone' => $booking->user->phone,
        ]);

        return $expectCreated ? Payment::find($response->assertCreated()->json('id')) : $response;
    }

    private function approve(Payment $payment): Payment
    {
        return $this->webhook($payment, 'approved');
    }

    private function decline(Payment $payment): Payment
    {
        return $this->webhook($payment, 'declined');
    }

    private function webhook(Payment $payment, string $status): Payment
    {
        $body = json_encode(['id' => "evt_{$status}_{$payment->id}", 'transaction_id' => $payment->provider_transaction_id, 'status' => $status]);
        $this->call('POST', '/api/v1/webhooks/payments', [], [], [], $this->transformHeadersToServerVars([
            'X-Fake-Signature' => hash_hmac('sha256', $body, config('app.key')), 'Content-Type' => 'application/json',
        ]), $body)->assertOk();

        return $payment->fresh();
    }
}
