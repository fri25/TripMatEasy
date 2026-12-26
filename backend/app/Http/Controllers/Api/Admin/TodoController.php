<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\BookingStatus;
use App\Enums\PartnerStatus;
use App\Enums\PaymentStatus;
use App\Enums\PayoutStatus;
use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Partner;
use App\Models\Payment;
use App\Models\Payout;
use App\Models\WebhookEvent;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Bloc « À traiter » du tableau de bord : tout ce qui attend une action de l'admin, du plus
 * urgent au moins urgent. Chaque groupe donne son total et jusqu'à 20 éléments.
 */
class TodoController extends Controller
{
    private const LIMIT = 20;

    public function index(): JsonResponse
    {
        $groups = [
            $this->group('refunds', 'Paiements à rembourser', 'critical',
                'Argent reçu mais réservation ou commande impossible à honorer. Remboursez le client puis marquez-le remboursé.',
                Payment::with('payable')->whereNotNull('refund_required_at')->whereNull('refunded_at')->oldest('refund_required_at'),
                fn (Payment $p) => [
                    'id' => $p->id, 'reference' => $p->reference, 'amount' => (int) $p->amount, 'method' => $p->method->value,
                    'payer_phone' => $p->payer_phone, 'reason' => $p->refund_reason, 'since' => $p->refund_required_at,
                    'about' => $p->payable?->reference,
                ]),

            $this->group('failed_payouts', 'Reversements en échec', 'critical',
                'Toutes les tentatives automatiques ont échoué : vérifiez le numéro du partenaire puis relancez.',
                Payout::with('partner:id,name')->where('status', PayoutStatus::Failed)->oldest(),
                fn (Payout $p) => [
                    'id' => $p->id, 'partner' => $p->partner?->name, 'amount' => (int) $p->net_amount,
                    'payout_phone' => $p->payout_phone, 'error' => $p->last_error, 'since' => $p->updated_at,
                ]),

            $this->group('disputes', 'Litiges ouverts', 'warning',
                'Le reversement au partenaire est bloqué jusqu\'à votre décision (Reversements > Programmés).',
                Booking::with('partner:id,name')->whereNotNull('disputed_at')->oldest('disputed_at'),
                fn (Booking $b) => [
                    'id' => $b->id, 'reference' => $b->reference, 'partner' => $b->partner?->name,
                    'reason' => $b->dispute_reason, 'since' => $b->disputed_at,
                ]),

            $this->group('unconfirmed', 'Réservations payées non confirmées', 'warning',
                'Le client a payé mais l\'hôtel n\'a pas confirmé : appelez l\'hôtel.',
                Booking::with('partner:id,name,phone')->where('status', BookingStatus::Paid)
                    ->where('updated_at', '<', now()->subMinutes((int) config('platform.bookings.partner_confirmation_minutes')))
                    ->oldest('updated_at'),
                fn (Booking $b) => [
                    'id' => $b->id, 'reference' => $b->reference, 'partner' => $b->partner?->name,
                    'partner_phone' => $b->partner?->phone, 'check_in' => $b->check_in?->toDateString(), 'since' => $b->updated_at,
                ]),

            $this->group('partners_without_payout', 'Établissements visibles sans numéro de reversement', 'warning',
                'Un paiement chez eux ne pourra pas être reversé : renseignez le gérant et son numéro Mobile Money.',
                Partner::with('city:id,name')->where('status', PartnerStatus::Active)
                    ->where(fn (Builder $q) => $q->whereNull('payout_phone')->orWhere('payout_phone', ''))
                    ->orderBy('name'),
                fn (Partner $p) => ['id' => $p->id, 'name' => $p->name, 'city' => $p->city?->name]),

            $this->group('failed_payments', 'Paiements échoués (48 h)', 'info',
                'Refusés, annulés ou en échec technique. Souvent sans gravité (PIN, solde) ; beaucoup d\'échecs = problème chez l\'agrégateur.',
                Payment::whereIn('status', [PaymentStatus::Declined, PaymentStatus::Cancelled, PaymentStatus::Failed])
                    ->where('updated_at', '>=', now()->subHours(48))->latest('updated_at'),
                fn (Payment $p) => [
                    'id' => $p->id, 'reference' => $p->reference, 'amount' => (int) $p->amount, 'method' => $p->method->value,
                    'payer_phone' => $p->payer_phone, 'status' => $p->status->value, 'since' => $p->updated_at,
                    'error' => $p->provider_payload['error'] ?? null,
                ]),

            $this->group('webhooks', 'Notifications de paiement non traitées', 'info',
                'Après plusieurs essais. La réconciliation automatique revérifie ces paiements toutes les 5 minutes.',
                WebhookEvent::whereNull('processed_at')->whereNotNull('error')->latest(),
                fn (WebhookEvent $w) => ['id' => $w->id, 'event_id' => $w->event_id, 'transaction_id' => $w->transaction_id, 'error' => $w->error, 'since' => $w->created_at]),
        ];

        return response()->json([
            'total' => array_sum(array_map(fn ($g) => $g['severity'] === 'info' ? 0 : $g['count'], $groups)),
            'groups' => array_values(array_filter($groups, fn ($g) => $g['count'] > 0)),
        ]);
    }

    /** Remboursement fait (hors plateforme, par Mobile Money) : il sort de la liste. */
    public function markRefunded(Request $request, Payment $payment): JsonResponse
    {
        $data = $request->validate(['note' => ['required', 'string', 'max:500']]);
        abort_unless($payment->refund_required_at && ! $payment->refunded_at, 409, 'Ce paiement n\'est pas à rembourser.');

        DB::transaction(function () use ($payment, $data, $request) {
            $payment->update([
                'status' => PaymentStatus::Refunded,
                'refunded_at' => now(),
                'refund_reason' => trim("{$payment->refund_reason}\nRemboursé par {$request->user()->name} : {$data['note']}"),
            ]);
            $payable = $payment->payable;
            if ($payable instanceof Booking && $payable->status === BookingStatus::ToRefund) {
                $payable->update(['status' => BookingStatus::Refunded]);
            }
        });

        return response()->json($payment->refresh());
    }

    /** @return array{key: string, title: string, severity: string, help: string, count: int, items: list<array>} */
    private function group(string $key, string $title, string $severity, string $help, Builder $query, callable $item): array
    {
        return [
            'key' => $key, 'title' => $title, 'severity' => $severity, 'help' => $help,
            'count' => (clone $query)->count(),
            'items' => $query->limit(self::LIMIT)->get()->map($item)->values()->all(),
        ];
    }
}
