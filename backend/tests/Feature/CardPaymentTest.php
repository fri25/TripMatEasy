<?php

namespace Tests\Feature;

use App\Enums\BookingStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Models\Booking;
use App\Models\Payment;
use App\Models\RoomType;
use App\Models\User;
use App\Services\Payments\Gateways\FakeGateway;
use App\Services\Payments\Gateways\FedaPayGateway;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Tâche 9 : paiement par carte (Visa, Mastercard) via la page de paiement FedaPay, pour les
 * visiteurs étrangers. Proposé seulement si FEDAPAY_CARD_ENABLED est activé.
 */
class CardPaymentTest extends TestCase
{
    use RefreshDatabase;

    private User $agent;

    private Booking $booking;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Storage::fake();
        config(['services.payment_gateway' => 'fake', 'services.fedapay.card_enabled' => false]);
        FakeGateway::reset();
        $this->agent = User::where('phone', '+2290190000001')->firstOrFail();
        Sanctum::actingAs($this->agent);
        $this->booking = Booking::find($this->postJson('/api/v1/bookings', [
            'room_type_id' => RoomType::where('name', 'Chambre climatisée')->value('id'),
            'check_in' => today()->addDays(3)->toDateString(), 'check_out' => today()->addDays(5)->toDateString(),
        ])->assertCreated()->json('id'));
    }

    protected function tearDown(): void
    {
        FakeGateway::reset();
        parent::tearDown();
    }

    public function test_card_is_not_offered_until_it_is_enabled(): void
    {
        $this->getJson('/api/v1/payment-methods')->assertOk()->assertExactJson([
            ['value' => 'mtn_momo', 'label' => 'MTN Mobile Money'],
            ['value' => 'moov_money', 'label' => 'Moov Money'],
        ]);
        $this->pay(['method' => 'card'])->assertUnprocessable()->assertJsonValidationErrors('method');
        $this->assertSame(0, Payment::count());
    }

    public function test_a_foreign_visitor_pays_by_card_through_the_checkout_page(): void
    {
        config(['services.fedapay.card_enabled' => true]);
        $this->getJson('/api/v1/payment-methods')->assertJsonFragment(['value' => 'card', 'label' => 'Carte bancaire']);

        // Sans numéro béninois : un numéro étranger ou aucun numéro
        $payment = Payment::find($this->pay(['method' => 'card', 'phone' => '+33612345678'])->assertCreated()
            ->assertJsonPath('checkout_url', fn ($url) => str_contains($url, '/paiement/retour/'))->json('id'));
        $this->assertSame(PaymentMethod::Card, $payment->method);
        $this->pay(['method' => 'card'])->assertCreated();

        // La banque valide : même webhook, même revérification, même reversement
        $body = json_encode(['id' => 'evt_card', 'transaction_id' => $payment->provider_transaction_id, 'status' => 'approved']);
        $this->call('POST', '/api/v1/webhooks/payments', [], [], [], $this->transformHeadersToServerVars([
            'X-Fake-Signature' => hash_hmac('sha256', $body, config('app.key')), 'Content-Type' => 'application/json',
        ]), $body)->assertOk();

        $this->assertSame(BookingStatus::Paid, $this->booking->fresh()->status);
        $this->assertSame(1, $payment->payouts()->count());
    }

    public function test_mobile_money_still_requires_a_beninese_number(): void
    {
        config(['services.fedapay.card_enabled' => true]);

        $this->pay(['method' => 'mtn_momo', 'phone' => '+33612345678'])->assertUnprocessable()->assertJsonValidationErrors('phone');
        $this->pay(['method' => 'mtn_momo'])->assertUnprocessable()->assertJsonValidationErrors('phone');
        $this->pay(['method' => 'mtn_momo', 'phone' => '+2290190000001'])->assertCreated()->assertJsonPath('checkout_url', null);
    }

    public function test_the_return_page_gets_the_result_even_if_the_webhook_is_late(): void
    {
        config(['services.fedapay.card_enabled' => true]);
        $payment = Payment::find($this->pay(['method' => 'card'])->json('id'));
        FakeGateway::setTransaction($payment->provider_transaction_id, PaymentStatus::Approved);

        $this->getJson("/api/v1/payments/{$payment->reference}")->assertJsonPath('status', 'pending'); // trop tôt

        $this->travel(30)->seconds();
        $this->getJson("/api/v1/payments/{$payment->reference}")->assertJsonPath('status', 'approved');
        $this->assertSame(BookingStatus::Paid, $this->booking->fresh()->status);
    }

    public function test_fedapay_card_payment_redirects_to_checkout_without_a_mobile_money_request(): void
    {
        Http::fake([
            '*/transactions' => Http::response(['v1/transaction' => ['id' => 77]]),
            '*/transactions/77/token' => Http::response(['token' => 'tok_77', 'url' => 'https://process.fedapay.com/tok_77']),
            '*' => Http::response(['message' => 'inattendu'], 500),
        ]);
        $gateway = new FedaPayGateway(['base_url' => 'https://sandbox-api.fedapay.com/v1', 'secret_key' => 'sk', 'callback_url' => 'https://tripmateasy.eflex.app/paiement/retour']);
        $payment = $this->booking->payments()->create([
            'amount' => 30000, 'currency' => 'XOF', 'method' => PaymentMethod::Card, 'payer_phone' => '+33612345678',
            'provider' => 'fedapay', 'status' => PaymentStatus::Pending, 'payer_id' => $this->agent->id,
        ]);

        $payment->update(['provider_transaction_id' => $gateway->createTransaction($payment)]);
        $this->assertSame('77', $payment->provider_transaction_id);
        $this->assertSame('https://process.fedapay.com/tok_77', $gateway->requestPayment($payment));
        Http::assertSentCount(2);
        Http::assertSent(fn (HttpRequest $r) => str_ends_with($r->url(), '/transactions')
            && $r['callback_url'] === "https://tripmateasy.eflex.app/paiement/retour/{$payment->reference}"
            && ! isset($r['customer']['phone_number'])); // numéro étranger non envoyé comme béninois
    }

    public function test_fedapay_mobile_money_still_sends_the_request_to_the_phone(): void
    {
        Http::fake([
            '*/transactions' => Http::response(['v1/transaction' => ['id' => 78]]),
            '*/transactions/78/token' => Http::response(['token' => 'tok_78', 'url' => 'https://process.fedapay.com/tok_78']),
            '*/mtn_open' => Http::response(['ok' => true]),
        ]);
        $gateway = new FedaPayGateway(['base_url' => 'https://sandbox-api.fedapay.com/v1', 'secret_key' => 'sk', 'callback_url' => 'https://x/paiement/retour']);
        $payment = $this->booking->payments()->create([
            'amount' => 30000, 'currency' => 'XOF', 'method' => PaymentMethod::MtnMomo, 'payer_phone' => '+2290190000001',
            'provider' => 'fedapay', 'status' => PaymentStatus::Pending,
        ]);

        $payment->update(['provider_transaction_id' => $gateway->createTransaction($payment)]);
        $this->assertNull($gateway->requestPayment($payment));
        Http::assertSent(fn (HttpRequest $r) => str_ends_with($r->url(), '/mtn_open') && $r['token'] === 'tok_78');
    }

    private function pay(array $data): TestResponse
    {
        return $this->postJson('/api/v1/payments', ['payable_type' => 'booking', 'payable_id' => $this->booking->id] + $data);
    }
}
