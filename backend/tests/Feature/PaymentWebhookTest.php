<?php

namespace Tests\Feature;

use App\Enums\BookingStatus;
use App\Enums\PaymentStatus;
use App\Exceptions\PaymentGatewayException;
use App\Jobs\ProcessPaymentWebhook;
use App\Models\Booking;
use App\Models\Document;
use App\Models\Payment;
use App\Models\Payout;
use App\Models\RoomType;
use App\Models\User;
use App\Models\WebhookEvent;
use App\Services\Payments\Gateways\FakeGateway;
use App\Services\Payments\Gateways\FedaPayGateway;
use App\Services\Payments\PaymentService;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Tâche 3 : webhook de paiement sûr (signature, idempotence, revérification, file).
 */
class PaymentWebhookTest extends TestCase
{
    use RefreshDatabase;

    private Booking $booking;

    private Payment $payment;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Storage::fake();
        config(['services.payment_gateway' => 'fake']);
        FakeGateway::reset();

        Sanctum::actingAs(User::where('phone', '+2290190000001')->first());
        $booking = $this->postJson('/api/v1/bookings', [
            'room_type_id' => RoomType::where('name', 'Chambre climatisée')->value('id'),
            'check_in' => today()->addDays(3)->toDateString(),
            'check_out' => today()->addDays(5)->toDateString(),
        ])->assertCreated()->json();
        $payment = $this->postJson('/api/v1/payments', [
            'payable_type' => 'booking', 'payable_id' => $booking['id'], 'method' => 'mtn_momo', 'phone' => '+2290190000001',
        ])->assertCreated()->json();

        $this->booking = Booking::findOrFail($booking['id']);
        $this->payment = Payment::findOrFail($payment['id']);
    }

    protected function tearDown(): void
    {
        FakeGateway::reset();
        parent::tearDown();
    }

    public function test_the_webhook_answers_immediately_and_defers_the_work_to_the_queue(): void
    {
        Queue::fake();

        $this->webhook('evt_1', 'approved')->assertOk();

        Queue::assertPushedOn('webhooks', ProcessPaymentWebhook::class);
        $this->assertSame(BookingStatus::PendingPayment, $this->booking->fresh()->status, 'pas encore traité');
        $this->assertSame($this->payment->provider_transaction_id, WebhookEvent::sole()->transaction_id);
    }

    public function test_the_same_event_received_twice_confirms_once_and_pays_out_once(): void
    {
        $this->webhook('evt_1', 'approved')->assertOk();
        $this->webhook('evt_1', 'approved')->assertOk();
        // Autre évènement pour la même transaction (ex. « transferred » après « approved »)
        $this->webhook('evt_2', 'approved')->assertOk();

        $this->assertSame(BookingStatus::Paid, $this->booking->fresh()->status);
        $this->assertSame(PaymentStatus::Approved, $this->payment->fresh()->status);
        $this->assertSame(1, Payout::count());
        $this->assertSame(1, Document::where('type', 'receipt')->count(), 'un seul reçu');
        $this->assertSame(2, WebhookEvent::count(), 'evt_1 enregistré une seule fois');
        $this->assertTrue(WebhookEvent::whereNull('processed_at')->doesntExist());
    }

    public function test_an_invalid_signature_is_rejected_logged_and_does_not_block_the_real_event(): void
    {
        Log::spy();

        $this->webhook('evt_1', 'approved', signature: 'fausse-signature')->assertStatus(400);

        Log::shouldHaveReceived('warning')->withArgs(fn ($message) => str_contains($message, 'signature invalide'))->once();
        $this->assertSame(0, WebhookEvent::count(), 'rien enregistré sous evt_1');
        $this->assertSame(BookingStatus::PendingPayment, $this->booking->fresh()->status);
        $this->assertSame(0, Payout::count());

        // Le vrai webhook, même identifiant, est bien traité ensuite
        $this->webhook('evt_1', 'approved')->assertOk();
        $this->assertSame(BookingStatus::Paid, $this->booking->fresh()->status);
    }

    public function test_a_tampered_body_with_a_reused_signature_is_rejected(): void
    {
        $body = $this->body('evt_1', 'declined');
        $signature = hash_hmac('sha256', $body, config('app.key'));
        $tampered = str_replace('declined', 'approved', $body);

        $this->postRaw($tampered, $signature)->assertStatus(400);
        $this->assertSame(PaymentStatus::Pending, $this->payment->fresh()->status);
    }

    public function test_a_failed_payment_does_not_confirm_the_booking_nor_pay_out(): void
    {
        $this->webhook('evt_1', 'declined')->assertOk();

        $this->assertSame(PaymentStatus::Declined, $this->payment->fresh()->status);
        $this->assertSame(BookingStatus::PendingPayment, $this->booking->fresh()->status);
        $this->assertSame(0, Payout::count());
        $this->assertSame(0, Document::count());
    }

    public function test_a_signed_webhook_is_not_trusted_if_the_gateway_says_otherwise(): void
    {
        FakeGateway::setTransaction($this->payment->provider_transaction_id, null); // encore en attente chez l'agrégateur

        $this->webhook('evt_1', 'approved')->assertOk();

        $this->assertSame(PaymentStatus::Pending, $this->payment->fresh()->status);
        $this->assertSame(0, Payout::count());
    }

    public function test_an_amount_mismatch_is_not_confirmed_and_alerts_the_admin(): void
    {
        Log::spy();
        FakeGateway::setTransaction($this->payment->provider_transaction_id, PaymentStatus::Approved, amount: 100);

        $this->webhook('evt_1', 'approved')->assertOk();

        $this->assertSame(PaymentStatus::Pending, $this->payment->fresh()->status);
        $this->assertSame(BookingStatus::PendingPayment, $this->booking->fresh()->status);
        $this->assertSame(0, Payout::count());
        Log::shouldHaveReceived('critical')->withArgs(fn ($m) => str_contains($m, 'NON confirmé'));
    }

    public function test_when_the_gateway_is_down_the_event_stays_pending_and_is_retried(): void
    {
        Queue::fake();
        $this->webhook('evt_1', 'approved')->assertOk();
        $event = WebhookEvent::sole();

        FakeGateway::$unreachable = true;
        try {
            (new ProcessPaymentWebhook($event->id))->handle(app(PaymentService::class));
            $this->fail('exception attendue : la file doit réessayer');
        } catch (PaymentGatewayException) {
        }
        $this->assertNull($event->fresh()->processed_at);
        $this->assertSame(PaymentStatus::Pending, $this->payment->fresh()->status);

        // L'agrégateur renvoie le webhook : le traitement est relancé
        FakeGateway::$unreachable = false;
        $this->webhook('evt_1', 'approved')->assertOk();
        Queue::assertPushed(ProcessPaymentWebhook::class, 2);

        (new ProcessPaymentWebhook($event->id))->handle(app(PaymentService::class));
        $this->assertNotNull($event->fresh()->processed_at);
        $this->assertSame(BookingStatus::Paid, $this->booking->fresh()->status);
        $this->assertSame(1, Payout::count());
    }

    public function test_reconciliation_confirms_a_payment_whose_webhook_never_arrived(): void
    {
        FakeGateway::setTransaction($this->payment->provider_transaction_id, PaymentStatus::Approved);

        $this->artisan('payments:reconcile')->expectsOutputToContain('0 confirmé')->assertSuccessful();
        $this->assertSame(PaymentStatus::Pending, $this->payment->fresh()->status, 'on laisse 2 min au webhook');

        $this->travel(3)->minutes();
        $this->artisan('payments:reconcile')->expectsOutputToContain('1 confirmé')->assertSuccessful();
        $this->artisan('payments:reconcile')->assertSuccessful();

        $this->assertSame(BookingStatus::Paid, $this->booking->fresh()->status);
        $this->assertSame(1, Payout::count());
    }

    public function test_fedapay_signature_check(): void
    {
        $gateway = new FedaPayGateway(['webhook_secret' => 'whsec_test', 'base_url' => 'https://sandbox-api.fedapay.com/v1', 'secret_key' => 'sk']);
        $body = '{"id":"evt_1","name":"transaction.approved","entity":{"id":42,"status":"approved"}}';
        $request = function (?string $header) use ($body) {
            return Request::create('/api/v1/webhooks/payments', 'POST', server: array_filter(['HTTP_X_FEDAPAY_SIGNATURE' => $header, 'CONTENT_TYPE' => 'application/json']), content: $body);
        };
        $sign = fn (int $t, string $secret = 'whsec_test') => "t={$t},s=".hash_hmac('sha256', "{$t}.{$body}", $secret);

        $this->assertTrue($gateway->verifyWebhookSignature($request($sign(time()))));
        $this->assertFalse($gateway->verifyWebhookSignature($request($sign(time(), 'autre_secret'))), 'mauvais secret');
        $this->assertFalse($gateway->verifyWebhookSignature($request($sign(time() - 600))), 'rejeu de plus de 5 min');
        $this->assertFalse($gateway->verifyWebhookSignature($request(null)), 'sans en-tête');

        $noSecret = new FedaPayGateway(['webhook_secret' => null, 'base_url' => 'x', 'secret_key' => 'sk']);
        $this->assertFalse($noSecret->verifyWebhookSignature($request($sign(time()))), 'secret non configuré : tout est refusé');
    }

    public function test_fedapay_transaction_is_read_back_from_the_api(): void
    {
        Http::fake([
            'sandbox-api.fedapay.com/v1/transactions/42' => Http::response(['v1/transaction' => [
                'id' => 42, 'status' => 'approved', 'amount' => 30000, 'fees' => 450, 'merchant_reference' => 'PAY-1',
            ]]),
            'sandbox-api.fedapay.com/v1/transactions/43' => Http::response(['message' => 'Not found'], 404),
        ]);
        $gateway = new FedaPayGateway(['base_url' => 'https://sandbox-api.fedapay.com/v1', 'secret_key' => 'sk']);

        $state = $gateway->fetchTransaction('42');
        $this->assertSame(PaymentStatus::Approved, $state->status);
        $this->assertSame(30000, $state->amount);
        $this->assertSame(450, $state->fee);
        $this->assertSame('PAY-1', $state->merchantReference);
        Http::assertSent(fn ($r) => $r->hasHeader('Authorization', 'Bearer sk'));

        $this->expectException(PaymentGatewayException::class);
        $gateway->fetchTransaction('43');
    }

    private function webhook(string $eventId, string $status, ?string $signature = null): TestResponse
    {
        $body = $this->body($eventId, $status);

        return $this->postRaw($body, $signature ?? hash_hmac('sha256', $body, config('app.key')));
    }

    private function body(string $eventId, string $status): string
    {
        return json_encode(['id' => $eventId, 'type' => "transaction.{$status}", 'transaction_id' => $this->payment->provider_transaction_id, 'status' => $status, 'fee' => 500]);
    }

    private function postRaw(string $body, string $signature): TestResponse
    {
        return $this->call('POST', '/api/v1/webhooks/payments', [], [], [],
            $this->transformHeadersToServerVars(['X-Fake-Signature' => $signature, 'Content-Type' => 'application/json']), $body);
    }
}
