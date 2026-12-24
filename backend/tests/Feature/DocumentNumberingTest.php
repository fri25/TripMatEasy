<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Document;
use App\Models\Payment;
use App\Models\RoomType;
use App\Models\User;
use App\Services\Documents\DocumentService;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * Numérotation des reçus : compteur verrouillé (l'ancien « count() FOR UPDATE » était refusé
 * par PostgreSQL, aucun reçu n'était généré en production).
 */
class DocumentNumberingTest extends TestCase
{
    use RefreshDatabase;

    public function test_receipts_are_numbered_in_sequence_after_existing_ones(): void
    {
        $this->seed(DatabaseSeeder::class);
        Storage::fake();
        $year = now()->year;

        // Reçus émis avant l'introduction du compteur
        $old = $this->payment('PAY-OLD');
        Document::forceCreate(['number' => "REC-{$year}-000007", 'type' => 'receipt', 'documentable_type' => $old->getMorphClass(), 'documentable_id' => $old->id, 'amount' => 1000, 'issued_at' => now()]);

        $service = app(DocumentService::class);
        $first = $service->receiptFor($this->payment('PAY-A'));
        $second = $service->receiptFor($this->payment('PAY-B'));

        $this->assertSame("REC-{$year}-000008", $first->number);
        $this->assertSame("REC-{$year}-000009", $second->number);
        Storage::assertExists($second->pdf_path);
    }

    private function payment(string $reference): Payment
    {
        $agent = User::where('phone', '+2290190000001')->firstOrFail();
        $room = RoomType::where('name', 'Chambre climatisée')->firstOrFail();
        $booking = Booking::create([
            'user_id' => $agent->id, 'partner_id' => $room->partner_id, 'room_type_id' => $room->id, 'check_in' => today()->addDay(), 'check_out' => today()->addDays(2),
            'nights' => 1, 'rooms' => 1, 'unit_price' => 1000, 'total_amount' => 1000, 'guest_name' => 'X', 'guest_phone' => '+2290190000001',
            'status' => 'paid',
        ]);

        return Payment::forceCreate([
            'reference' => $reference, 'payable_type' => $booking->getMorphClass(), 'payable_id' => $booking->id,
            'amount' => 1000, 'method' => 'mtn_momo', 'status' => 'approved', 'payer_id' => $agent->id,
        ]);
    }
}
