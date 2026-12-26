<?php

namespace Tests\Feature;

use App\Models\Payment;
use App\Models\RoomType;
use App\Models\User;
use App\Services\Payments\Gateways\FakeGateway;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Tâche 7 : la liste des réservations (gardée hors ligne par le service worker) contient tout
 * ce que le billet montre à l'hôtel : adresse, téléphone, paiement confirmé et numéro de reçu.
 */
class BookingPassDataTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_bookings_list_carries_everything_the_offline_pass_shows(): void
    {
        $this->seed(DatabaseSeeder::class);
        Storage::fake();
        config(['services.payment_gateway' => 'fake']);
        FakeGateway::reset();
        $agent = User::where('phone', '+2290190000001')->firstOrFail();
        Sanctum::actingAs($agent);

        $booking = $this->postJson('/api/v1/bookings', [
            'room_type_id' => RoomType::where('name', 'Chambre climatisée')->value('id'),
            'check_in' => today()->addDays(3)->toDateString(), 'check_out' => today()->addDays(5)->toDateString(),
        ])->assertCreated()->json();
        $pay = fn () => Payment::find($this->postJson('/api/v1/payments', [
            'payable_type' => 'booking', 'payable_id' => $booking['id'], 'method' => 'mtn_momo', 'phone' => $agent->phone,
        ])->assertCreated()->json('id'));
        [$paid, $double] = [$pay(), $pay()];
        foreach ([$paid, $double] as $payment) {
            $body = json_encode(['id' => 'evt_'.$payment->id, 'transaction_id' => $payment->provider_transaction_id, 'status' => 'approved']);
            $this->call('POST', '/api/v1/webhooks/payments', [], [], [], $this->transformHeadersToServerVars([
                'X-Fake-Signature' => hash_hmac('sha256', $body, config('app.key')), 'Content-Type' => 'application/json',
            ]), $body)->assertOk();
        }

        $item = $this->getJson('/api/v1/bookings')->assertOk()->json('0');

        $this->assertSame($booking['reference'], $item['reference']);
        $this->assertSame('paid', $item['status']);
        $this->assertArrayHasKey('address', $item['partner']);
        $this->assertArrayHasKey('district', $item['partner']);
        $this->assertNotEmpty($item['partner']['phone']);
        $this->assertArrayNotHasKey('payout_phone', $item['partner'], 'aucune donnée privée du partenaire');
        $this->assertCount(1, $item['payments'], 'le double paiement à rembourser n\'est pas présenté comme preuve');
        $this->assertSame($paid->reference, $item['payments'][0]['reference']);
        $this->assertMatchesRegularExpression('/^REC-\d{4}-\d{6}$/', $item['payments'][0]['receipt']['number']);

        // Le reçu se télécharge à l'adresse que le service worker garde en cache
        $this->get('/api/v1/documents/'.$item['payments'][0]['receipt']['number'])->assertOk();
    }
}
