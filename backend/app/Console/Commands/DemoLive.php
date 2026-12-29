<?php

namespace App\Console\Commands;

use App\Enums\PaymentStatus;
use App\Models\NotificationLog;
use App\Models\Payment;
use App\Services\Payments\Contracts\PaymentGateway;
use App\Services\Payments\WebhookProcessor;
use Illuminate\Console\Command;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * Présentation en LOCAL : remplace le téléphone du client et WhatsApp.
 *  - valide les paiements simulés quelques secondes après la demande, par le même webhook signé
 *    qu'en vrai (la file doit tourner : php artisan queue:work) ;
 *  - affiche en direct les messages envoyés : codes de connexion, commandes, liens vendeur.
 */
class DemoLive extends Command
{
    protected $signature = 'tripizi:demo-live {--delai=5 : Secondes avant de valider un paiement} {--once : Un seul passage}';

    protected $description = 'Démo locale : valide les paiements simulés et affiche les messages envoyés';

    public function handle(PaymentGateway $gateway, WebhookProcessor $webhooks): int
    {
        if (! $this->laravel->environment('local', 'testing') || $gateway->name() !== 'fake') {
            $this->error('Refusé : réservé au poste local, avec PAYMENT_GATEWAY=fake.');

            return self::FAILURE;
        }

        $since = now(); // les paiements en attente d'avant la présentation ne bougent pas
        $lastLog = $this->option('once') ? 0 : (int) NotificationLog::max('id');
        $this->info('Démo en direct : paiements simulés validés tout seuls. Ctrl+C pour arrêter.');

        do {
            NotificationLog::where('id', '>', $lastLog)->orderBy('id')->get()->each(function (NotificationLog $log) use (&$lastLog) {
                $lastLog = $log->id;
                $this->newLine();
                $this->line("<fg=green>[{$log->channel->value} pour {$log->to}]</> {$log->body}");
            });

            Payment::where('provider', 'fake')->where('status', PaymentStatus::Pending)
                ->whereNotNull('provider_transaction_id')
                ->when(! $this->option('once'), fn ($q) => $q->where('created_at', '>=', $since))
                ->where('created_at', '<=', now()->subSeconds((int) $this->option('delai')))
                ->get()->each(fn (Payment $payment) => $this->approve($payment, $webhooks));

            if (! $this->option('once')) {
                sleep(1);
            }
        } while (! $this->option('once'));

        return self::SUCCESS;
    }

    private function approve(Payment $payment, WebhookProcessor $webhooks): void
    {
        $body = json_encode(['id' => 'evt_demo_'.Str::lower($payment->reference), 'transaction_id' => $payment->provider_transaction_id, 'status' => 'approved']);
        $request = Request::create('/api/v1/webhooks/payments', 'POST', server: [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_FAKE_SIGNATURE' => hash_hmac('sha256', $body, (string) config('app.key')),
        ], content: $body);

        if ($webhooks->handle($request)) {
            $this->line("<fg=yellow>[paiement]</> {$payment->reference} : {$payment->amount} FCFA validés");
        }
    }
}
