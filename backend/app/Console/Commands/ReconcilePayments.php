<?php

namespace App\Console\Commands;

use App\Enums\PaymentStatus;
use App\Models\Payment;
use App\Services\Payments\Contracts\PaymentGateway;
use App\Services\Payments\PaymentService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Filet de sécurité si un webhook n'arrive jamais (réseau saturé, panne chez l'agrégateur) :
 * relit chez l'agrégateur les paiements encore « en attente » et applique leur état.
 * Planifiée toutes les 5 minutes ; même chemin que les webhooks, donc idempotente.
 */
class ReconcilePayments extends Command
{
    protected $signature = 'payments:reconcile
        {--since=24 : ne regarde que les paiements créés depuis N heures}
        {--older-than=2 : laisse N minutes au webhook avant de vérifier}';

    protected $description = 'Revérifie auprès de l\'agrégateur les paiements restés en attente';

    public function handle(PaymentService $payments, PaymentGateway $gateway): int
    {
        $pending = Payment::where('status', PaymentStatus::Pending)
            ->where('provider', $gateway->name())
            ->whereNotNull('provider_transaction_id')
            ->whereBetween('created_at', [now()->subHours((int) $this->option('since')), now()->subMinutes((int) $this->option('older-than'))])
            ->orderBy('id')
            ->limit(200)
            ->get();

        [$confirmed, $errors] = [0, 0];
        foreach ($pending as $payment) {
            try {
                $payments->syncWithGateway($payment->provider_transaction_id) && $confirmed++;
            } catch (Throwable $e) {
                $errors++;
                Log::warning('Réconciliation : agrégateur injoignable', ['payment' => $payment->reference, 'error' => $e->getMessage()]);
            }
        }

        $this->line("{$pending->count()} paiement(s) en attente vérifié(s), {$confirmed} confirmé(s), {$errors} erreur(s).");

        return self::SUCCESS;
    }
}
