<?php

namespace Tests\Feature;

use App\Enums\BookingStatus;
use App\Enums\PaymentStatus;
use App\Enums\PayoutStatus;
use App\Enums\UserRole;
use App\Jobs\ProcessPayout;
use App\Models\Booking;
use App\Models\Payment;
use App\Models\Payout;
use App\Models\RoomType;
use App\Models\User;
use App\Services\Notifications\NotificationService;
use App\Services\Payments\Contracts\PaymentGateway;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;
use Throwable;

/**
 * Coupures réseau avec FedaPay, au pire moment : FedaPay a agi, mais sa réponse n'arrive pas.
 *  - un client débité retrouve toujours sa commande ;
 *  - un partenaire n'est jamais payé deux fois.
 *
 * FedaPay est simulé ici (transactions, transferts, références uniques), d'après sa documentation.
 */
class FedaPayReliabilityTest extends TestCase
{
    use RefreshDatabase;

    private const SECRET = 'whsec_test';

    /** @var array<int, array> */
    private array $transactions = [];

    /** @var array<int, array> */
    private array $payouts = [];

    /** @var list<string> requêtes reçues par FedaPay, « MÉTHODE chemin » */
    private array $calls = [];

    /** @var array<string, string> « MÉTHODE chemin » => lost (traitée, réponse perdue) | down (jamais reçue) | 4xx, 5xx */
    private array $trouble = [];

    /** @var list<int> transferts réellement versés, dans l'ordre */
    private array $moneySent = [];

    private Booking $booking;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Storage::fake();
        config(['services.payment_gateway' => 'fedapay', 'services.fedapay' => [
            'base_url' => 'https://sandbox-api.fedapay.com/v1', 'secret_key' => 'sk', 'webhook_secret' => self::SECRET,
            'callback_url' => 'https://tripizi.test/paiement/retour', 'card_enabled' => false,
        ]]);
        $this->app->forgetInstance(PaymentGateway::class);
        Http::fake(fn (HttpRequest $r) => $this->fedapay($r));

        Sanctum::actingAs(User::where('phone', '+2290190000001')->firstOrFail());
        $this->booking = Booking::findOrFail($this->postJson('/api/v1/bookings', [
            'room_type_id' => RoomType::where('name', 'Chambre climatisée')->value('id'),
            'check_in' => today()->addDays(3)->toDateString(), 'check_out' => today()->addDays(5)->toDateString(),
        ])->assertCreated()->json('id'));
    }

    // --- Client débité, commande perdue ------------------------------------------

    public function test_a_normal_payment_is_confirmed(): void
    {
        $this->pay()->assertCreated()->assertJsonPath('status', 'pending');
        $this->customerApproves(1);

        $this->assertSame(PaymentStatus::Approved, Payment::sole()->status);
        $this->assertSame(BookingStatus::Paid, $this->booking->fresh()->status);
    }

    public function test_the_customer_is_charged_although_the_reply_to_the_phone_request_was_lost(): void
    {
        foreach (['lost', '504'] as $i => $trouble) {
            $this->trouble = ['POST /mtn_open' => $trouble];
            $this->pay()->assertCreated()->assertJsonPath('status', 'pending');
            $payment = Payment::latest('id')->first();
            $this->assertSame((string) ($i + 1), $payment->provider_transaction_id, 'identifiant enregistré avant la demande');
        }
        $this->assertCount(2, $this->callsTo('POST /mtn_open'), 'une demande par essai, jamais renvoyée toute seule');

        $this->customerApproves(1);
        $this->assertSame(PaymentStatus::Approved, Payment::oldest('id')->first()->status);
        $this->assertSame(BookingStatus::Paid, $this->booking->fresh()->status);
        $this->assertSame(1, Payout::count());
    }

    public function test_without_any_webhook_the_reconciliation_finds_the_lost_payment(): void
    {
        $this->trouble = ['POST /mtn_open' => 'lost'];
        $this->pay()->assertCreated();
        $this->transactions[1]['status'] = 'approved';

        $this->travel(3)->minutes();
        $this->artisan('payments:reconcile')->expectsOutputToContain('1 confirmé')->assertSuccessful();
        $this->assertSame(BookingStatus::Paid, $this->booking->fresh()->status);
    }

    public function test_nothing_is_asked_to_the_customer_when_the_first_steps_fail(): void
    {
        foreach (['POST /transactions' => 'down', 'POST /transactions/1/token' => '500', 'POST /mtn_open' => '422'] as $call => $trouble) {
            $this->trouble = [$call => $trouble];
            $this->pay()->assertStatus(503);
            $this->assertSame(PaymentStatus::Failed, Payment::latest('id')->first()->status, $call);
        }
    }

    public function test_a_transaction_whose_creation_reply_was_lost_is_found_by_its_reference(): void
    {
        $this->trouble = ['POST /transactions' => 'lost'];
        $this->pay()->assertStatus(503);
        $this->assertCount(1, $this->callsTo('POST /transactions'), 'création jamais renvoyée toute seule');
        $this->assertNull(Payment::sole()->provider_transaction_id);

        $this->customerApproves(1);
        $this->assertSame('1', Payment::sole()->provider_transaction_id);
        $this->assertSame(BookingStatus::Paid, $this->booking->fresh()->status);
    }

    public function test_a_transaction_that_is_not_ours_changes_nothing(): void
    {
        $this->pay()->assertCreated();
        $this->transactions[9] = ['id' => 9, 'status' => 'pending', 'amount' => 30000, 'merchant_reference' => 'AUTRE-SITE'];
        // Même référence que notre paiement, mais une autre transaction : la nôtre fait foi
        $this->transactions[10] = ['id' => 10, 'status' => 'pending', 'amount' => 30000, 'merchant_reference' => Payment::sole()->reference];

        $this->customerApproves(9);
        $this->customerApproves(10);
        $this->assertSame(PaymentStatus::Pending, Payment::sole()->status);
        $this->assertSame('1', Payment::sole()->provider_transaction_id);
    }

    // --- Double versement ----------------------------------------------------------

    public function test_a_payout_whose_start_reply_was_lost_is_not_sent_twice(): void
    {
        $payout = $this->pendingPayout();
        $this->trouble = ['PUT /payouts/start' => 'lost'];
        $this->attempt($payout, fails: true);
        $this->assertSame(PayoutStatus::Pending, $payout->fresh()->status);
        $this->assertSame('1', $payout->fresh()->provider_payout_id);

        $this->trouble = [];
        $this->attempt($payout);
        $this->assertSame(PayoutStatus::Sent, $payout->fresh()->status);
        $this->assertSame([1], $this->moneySent);
        $this->assertCount(1, $this->callsTo('POST /payouts'));
        $this->assertCount(1, $this->callsTo('PUT /payouts/start'));
    }

    public function test_a_payout_whose_creation_reply_was_lost_is_found_again(): void
    {
        $payout = $this->pendingPayout();
        $this->trouble = ['POST /payouts' => 'lost'];
        $this->attempt($payout, fails: true);
        $this->assertSame([], $this->moneySent, 'créer un transfert ne verse rien');

        $this->trouble = [];
        $this->attempt($payout);
        $this->assertSame([1], $this->moneySent);
        $this->assertCount(1, $this->payouts);
    }

    public function test_a_start_that_never_reached_fedapay_is_sent_again_to_the_current_number(): void
    {
        $payout = $this->pendingPayout();
        $this->trouble = ['PUT /payouts/start' => 'down'];
        $this->attempt($payout, fails: true);
        $payout->fresh()->update(['payout_phone' => '+2290190000099']);

        $this->trouble = [];
        $this->attempt($payout);
        $this->assertSame([1], $this->moneySent);
        $this->assertSame('+2290190000099', $this->payouts[1]['phone']);
    }

    public function test_nothing_is_sent_while_the_state_of_the_payout_is_unknown(): void
    {
        $payout = $this->pendingPayout();
        $this->trouble = ['PUT /payouts/start' => 'lost'];
        $this->attempt($payout, fails: true);

        foreach (['down', '500', '404'] as $trouble) {
            $this->trouble = ['GET /payouts/1' => $trouble];
            $this->attempt($payout, fails: true);
        }
        $this->payouts[1]['status'] = 'nouvel_etat';
        $this->trouble = [];
        $this->attempt($payout, fails: true);
        $this->assertSame([1], $this->moneySent);
    }

    public function test_a_payout_failed_after_every_retry_can_be_relaunched_without_paying_twice(): void
    {
        $payout = $this->pendingPayout();
        $this->trouble = ['PUT /payouts/start' => 'lost'];
        $this->attempt($payout, fails: true);
        Log::spy();
        (new ProcessPayout($payout->id))->failed(new \RuntimeException('délai dépassé'));
        Log::shouldHaveReceived('critical')->withArgs(fn ($m) => str_contains($m, 'ne versez rien à la main'));

        $this->trouble = [];
        $this->asAdmin()->postJson("/api/v1/admin/payouts/{$payout->id}/retry")->assertOk();
        $this->assertSame(PayoutStatus::Sent, $payout->fresh()->status);
        $this->assertSame([1], $this->moneySent);
    }

    public function test_a_payout_refused_by_fedapay_waits_for_the_admin_then_uses_a_new_reference(): void
    {
        $payout = $this->pendingPayout();
        $this->trouble = ['PUT /payouts/start' => 'down'];
        $this->attempt($payout, fails: true);
        $this->payouts[1]['status'] = 'failed';

        $this->trouble = [];
        $this->attempt($payout);
        $this->assertSame(PayoutStatus::Failed, $payout->fresh()->status);
        $this->assertSame([], $this->moneySent);

        $this->asAdmin()->postJson("/api/v1/admin/payouts/{$payout->id}/retry")->assertOk();
        $this->assertSame(PayoutStatus::Sent, $payout->fresh()->status);
        $this->assertSame([2], $this->moneySent);
        $this->assertNotSame($this->payouts[1]['merchant_reference'], $this->payouts[2]['merchant_reference']);
    }

    public function test_an_interrupted_attempt_is_resumed_but_a_running_one_is_left_alone(): void
    {
        $payout = $this->pendingPayout();
        $payout->update(['status' => PayoutStatus::Processing, 'attempts' => 1]);

        $this->travel(60)->seconds();
        $this->attempt($payout);
        $this->assertSame([], $this->moneySent, 'un autre essai est peut-être en cours');

        // Au plus tôt, la file relance l'essai 65 s après la dernière écriture
        $this->travel(5)->seconds();
        $this->attempt($payout);
        $this->attempt($payout);
        $this->assertSame([1], $this->moneySent);
    }

    public function test_the_client_cannot_be_refunded_while_the_payout_may_have_left(): void
    {
        $payout = $this->pendingPayout();
        $this->trouble = ['PUT /payouts/start' => 'lost'];
        $refund = fn () => $this->asAdmin()->putJson("/api/v1/admin/bookings/{$this->booking->id}/dispute", ['action' => 'refund_client', 'reason' => 'Hôtel fermé']);

        $refund()->assertStatus(409); // en file : partira d'un instant à l'autre
        $this->attempt($payout, fails: true);
        $payout->fresh()->update(['status' => PayoutStatus::Failed]);
        $refund()->assertStatus(409);
    }

    // --- Outils --------------------------------------------------------------------

    private function pay(): TestResponse
    {
        return $this->postJson('/api/v1/payments', ['payable_type' => 'booking', 'payable_id' => $this->booking->id, 'method' => 'mtn_momo', 'phone' => '+2290190000001']);
    }

    /** Le client tape son code : FedaPay débite, puis envoie son webhook signé. */
    private function customerApproves(int $id): void
    {
        $this->trouble = [];
        $this->transactions[$id]['status'] = 'approved';
        $body = json_encode(['id' => "evt_{$id}", 'name' => 'transaction.approved', 'entity' => $this->transactions[$id]]);
        $time = time();
        $this->call('POST', '/api/v1/webhooks/payments', [], [], [], $this->transformHeadersToServerVars([
            'X-FEDAPAY-SIGNATURE' => "t={$time},s=".hash_hmac('sha256', "{$time}.{$body}", self::SECRET), 'Content-Type' => 'application/json',
        ]), $body)->assertOk();
    }

    /** Réservation payée, part du partenaire prête à partir. */
    private function pendingPayout(): Payout
    {
        $this->pay()->assertCreated();
        $this->customerApproves(1);
        $payout = Payout::sole();
        $payout->update(['status' => PayoutStatus::Pending]);
        $this->calls = [];

        return $payout;
    }

    private function attempt(Payout $payout, bool $fails = false): void
    {
        $failed = false;
        try {
            (new ProcessPayout($payout->id))->handle(app(PaymentGateway::class), app(NotificationService::class));
        } catch (Throwable) {
            $failed = true; // la file réessaiera
        }
        $this->assertSame($fails, $failed);
    }

    private function asAdmin(): static
    {
        Sanctum::actingAs(User::where('role', UserRole::Admin)->firstOrFail());

        return $this;
    }

    /** @return list<string> */
    private function callsTo(string $call): array
    {
        return array_values(array_filter($this->calls, fn (string $c) => $c === $call));
    }

    private function fedapay(HttpRequest $request)
    {
        $path = str_replace('https://sandbox-api.fedapay.com/v1', '', $request->url());
        $this->calls[] = $call = "{$request->method()} {$path}";
        $trouble = $this->trouble[$call] ?? null;
        if ($trouble === 'down') {
            throw new ConnectionException('Connexion impossible');
        }
        if ($trouble !== null && $trouble !== 'lost') {
            return Http::response(['message' => 'erreur'], (int) $trouble);
        }

        $response = $this->answer($request, $path);
        if ($trouble === 'lost') {
            throw new ConnectionException('cURL error 28: Operation timed out');
        }

        return $response;
    }

    private function answer(HttpRequest $request, string $path)
    {
        if ($request->method() === 'POST' && in_array($path, ['/transactions', '/payouts'], true)) {
            $kind = trim($path, '/');
            if (in_array($request['merchant_reference'], array_column($this->{$kind}, 'merchant_reference'), true)) {
                return Http::response(['message' => 'merchant_reference déjà utilisée'], 400);
            }
            $id = count($this->{$kind}) + 1;
            $this->{$kind}[$id] = ['id' => $id, 'status' => 'pending', 'amount' => $request['amount'], 'merchant_reference' => $request['merchant_reference']];

            return Http::response(['v1/'.rtrim($kind, 's') => $this->{$kind}[$id]]);
        }
        if (preg_match('#^/transactions/(\d+)/token$#', $path)) {
            return Http::response(['token' => 'tok', 'url' => 'https://process.fedapay.com/tok']);
        }
        if ($path === '/mtn_open') {
            return Http::response(['ok' => true]);
        }
        if ($path === '/payouts/start') {
            foreach ($request['payouts'] as $start) {
                $this->payouts[$start['id']] = ['status' => 'started', 'phone' => $start['phone_number']['number']] + $this->payouts[$start['id']];
                $this->moneySent[] = $start['id'];
            }

            return Http::response(['v1/payouts' => array_values($this->payouts)]);
        }

        $found = match (true) {
            (bool) preg_match('#^/transactions/(\d+)$#', $path, $m) => ['v1/transaction', $this->transactions[$m[1]] ?? null],
            (bool) preg_match('#^/payouts/(\d+)$#', $path, $m) => ['v1/payout', $this->payouts[$m[1]] ?? null],
            (bool) preg_match('#^/payouts/merchant/(.+)$#', $path, $m) => ['v1/payout', collect($this->payouts)->firstWhere('merchant_reference', rawurldecode($m[1]))],
            default => ['', null],
        };

        return $found[1] ? Http::response([$found[0] => $found[1]]) : Http::response(['message' => 'introuvable'], 404);
    }
}
