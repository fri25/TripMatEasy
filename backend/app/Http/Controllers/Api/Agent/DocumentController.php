<?php

namespace App\Http\Controllers\Api\Agent;

use App\Http\Controllers\Controller;
use App\Models\Document;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Reçus et factures : liste, téléchargement PDF, export CSV pour les remboursements (CDC 4.1.7).
 */
class DocumentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        return response()->json($this->visible($request)->latest('issued_at')->get());
    }

    public function download(Request $request, string $number): StreamedResponse
    {
        $doc = $this->visible($request)->where('number', $number)->firstOrFail();

        return Storage::download($doc->pdf_path, "{$doc->number}.pdf");
    }

    public function export(Request $request): StreamedResponse
    {
        $docs = $this->visible($request)->orderBy('issued_at')->get();

        return response()->streamDownload(function () use ($docs) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Numéro', 'Type', 'Date', 'Montant (FCFA)'], ';');
            foreach ($docs as $d) {
                fputcsv($out, [$d->number, $d->type->label(), $d->issued_at->format('d/m/Y'), $d->amount], ';');
            }
            fclose($out);
        }, 'recus-mission.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    private function visible(Request $request)
    {
        $user = $request->user();

        return Document::query()->where(fn ($q) => $q
            ->where('user_id', $user->id)
            ->when($user->structure_id, fn ($q, $id) => $q->orWhere('structure_id', $id)));
    }
}
