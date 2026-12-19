<?php

namespace App\Services\Documents;

use App\Enums\DocumentType;
use App\Models\Booking;
use App\Models\Document;
use App\Models\GroupBooking;
use App\Models\Order;
use App\Models\Payment;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Reçus PDF (CDC 4.1.7) et documents administratifs des structures :
 * devis, facture globale et liste des bénéficiaires (CDC 4.2.6).
 */
class DocumentService
{
    /** Relations affichées par les PDF, chargées en une fois. */
    private const MISSION_RELATIONS = ['structure', 'city', 'bookings.partner', 'bookings.roomType', 'orders.partner', 'members.booking.partner'];

    public function receiptFor(Payment $payment): Document
    {
        $payment->loadMissing('payer.structure', 'payable');
        $payable = $payment->payable;
        match (true) {
            $payable instanceof GroupBooking => $payable->loadMissing(self::MISSION_RELATIONS),
            $payable instanceof Booking => $payable->loadMissing('partner', 'roomType'),
            $payable instanceof Order => $payable->loadMissing('partner', 'items'),
            default => null,
        };

        return $payment->payable_type === (new GroupBooking)->getMorphClass()
            ? $this->issue(DocumentType::Invoice, $payment->payable, $payment->amount, 'documents.invoice', ['payment' => $payment, 'mission' => $payment->payable])
            : $this->issue(DocumentType::Receipt, $payment, $payment->amount, 'documents.receipt', ['payment' => $payment, 'item' => $payment->payable], userId: $payment->payer_id);
    }

    public function quoteFor(GroupBooking $mission): Document
    {
        $mission->loadMissing(self::MISSION_RELATIONS);

        return $this->issue(DocumentType::Quote, $mission, $mission->total_amount, 'documents.quote', ['mission' => $mission]);
    }

    /**
     * Prochain numéro, sans trou ni doublon même avec plusieurs workers : la ligne du compteur
     * (type, année) est verrouillée jusqu'à la fin de la transaction du document.
     */
    private function nextNumber(DocumentType $type, string $prefix, int $year): int
    {
        // Première utilisation pour l'année : on repart du plus grand numéro déjà attribué
        $highest = Document::where('number', 'like', "{$prefix}-{$year}-%")->max('number');
        DB::table('document_counters')->insertOrIgnore([
            'type' => $type->value, 'year' => $year, 'last_number' => $highest ? (int) substr($highest, -6) : 0,
        ]);

        $counter = DB::table('document_counters')->where('type', $type->value)->where('year', $year)->lockForUpdate()->first();
        $next = $counter->last_number + 1;
        DB::table('document_counters')->where('type', $type->value)->where('year', $year)->update(['last_number' => $next]);

        return $next;
    }

    private function issue(DocumentType $type, $documentable, int $amount, string $view, array $data, ?int $userId = null): Document
    {
        return DB::transaction(function () use ($type, $documentable, $amount, $view, $data, $userId) {
            $prefix = match ($type) {
                DocumentType::Receipt => 'REC',
                DocumentType::Quote => 'DEV',
                DocumentType::Invoice => 'FAC',
            };
            $year = now()->year;
            $number = sprintf('%s-%d-%06d', $prefix, $year, $this->nextNumber($type, $prefix, $year));

            $document = $documentable->morphMany(Document::class, 'documentable')->create([
                'number' => $number,
                'type' => $type,
                'user_id' => $userId,
                'structure_id' => $documentable->structure_id ?? null,
                'amount' => $amount,
                'issued_at' => now(),
            ]);

            $path = "documents/{$year}/{$number}.pdf";
            Storage::put($path, Pdf::loadView($view, $data + ['document' => $document])->output());
            $document->update(['pdf_path' => $path]);

            return $document;
        });
    }
}
