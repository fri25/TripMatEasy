<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\BookingStatus;
use App\Enums\PartnerStatus;
use App\Enums\PartnerType;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\PayoutStatus;
use App\Enums\PayoutTrigger;
use App\Enums\ReviewStatus;
use App\Http\Controllers\Controller;
use App\Jobs\ProcessPayout;
use App\Models\Booking;
use App\Models\City;
use App\Models\Order;
use App\Models\Partner;
use App\Models\Payment;
use App\Models\Payout;
use App\Models\Review;
use App\Models\Setting;
use App\Services\Auth\LoginEmail;
use App\Services\Payments\PayoutRelease;
use App\Support\Settings;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use App\Support\Phone;

/**
 * Back-office (CDC 4.4).
 */
class AdminController extends Controller
{
    /**
     * Rattache un établissement déjà en base (fiche de prospection, changement de gérant)
     * à son propriétaire : celui-ci se connecte ensuite avec son numéro à l'espace partenaire.
     */
    public function assignOwner(Request $request, Partner $partner): JsonResponse
    {
        $phone = [Phone::RULE];
        $data = $request->validate([
            'owner_name' => ['required', 'string', 'max:120'],
            'owner_phone' => ['required', ...$phone],
            'owner_email' => ['nullable', 'email', 'max:190'],
            'phone' => ['nullable', ...$phone],
            'whatsapp' => ['nullable', ...$phone],
            'payout_phone' => ['required', ...$phone],
            'payout_method' => ['required', Rule::in([PaymentMethod::MtnMomo->value, PaymentMethod::MoovMoney->value])],
        ], ['regex' => 'Numéro au format +229 01 suivi de 8 chiffres.']);

        DB::transaction(function () use ($data, $partner) {
            $partner->owner_id = LoginEmail::owner($data['owner_name'], $data['owner_phone'], $data['owner_email'] ?? null)->id;
            $partner->fill(collect($data)->only('phone', 'whatsapp', 'payout_phone', 'payout_method')->filter()->all());
            $partner->save();
        });

        return response()->json($partner->load('owner:id,name,phone,email', 'city:id,name')->makeVisible(Partner::PRIVATE_FIELDS));
    }

    public function partners(Request $request): JsonResponse
    {
        return response()->json(
            Partner::with('owner:id,name,phone,email', 'city:id,name')
                ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
                ->latest()->paginate(50)
                ->through(fn (Partner $p) => $p->makeVisible(Partner::PRIVATE_FIELDS))
        );
    }

    /**
     * Inscription accompagnée (CDC 4.3.1) : l'équipe crée le compte du propriétaire et
     * l'établissement, en attente jusqu'à la vérification sur place.
     */
    public function storePartner(Request $request): JsonResponse
    {
        $data = $request->validate([
            'owner_name' => ['required', 'string', 'max:120'],
            'owner_phone' => ['required', Phone::RULE],
            'owner_email' => ['nullable', 'email', 'max:190'],
            'type' => ['required', Rule::enum(PartnerType::class)],
            'name' => ['required', 'string', 'max:150'],
            'city_id' => ['required', 'exists:cities,id'],
            'district' => ['nullable', 'string', 'max:120'],
            'phone' => ['required', Phone::RULE],
            'whatsapp' => ['nullable', Phone::RULE],
            'payout_phone' => ['required', Phone::RULE],
            'payout_method' => ['required', Rule::in([PaymentMethod::MtnMomo->value, PaymentMethod::MoovMoney->value])],
            'commission_rate' => ['nullable', 'numeric', 'between:0,50'],
        ]);

        $partner = DB::transaction(function () use ($data) {
            $owner = LoginEmail::owner($data['owner_name'], $data['owner_phone'], $data['owner_email'] ?? null);
            Partner::refuseDuplicate($owner, (int) $data['city_id'], $data['type'], $data['name']);

            $partner = new Partner(collect($data)->except('owner_name', 'owner_phone', 'owner_email')->all());
            $partner->owner_id = $owner->id;
            $partner->slug = Str::slug($data['name']).'-'.Str::lower(Str::random(4));
            $partner->status = PartnerStatus::Pending;
            $partner->save();

            return $partner;
        });

        return response()->json($partner->load('owner:id,name,phone,email', 'city:id,name')->makeVisible(Partner::PRIVATE_FIELDS), 201);
    }

    /**
     * Retire une fiche en double ou créée par erreur. Jamais une fiche qui a servi : ses commandes,
     * réservations et reversements doivent rester consultables. Elle se suspend.
     */
    public function deletePartner(Partner $partner): JsonResponse
    {
        $used = Booking::where('partner_id', $partner->id)->exists()
            || Order::where('partner_id', $partner->id)->exists()
            || $partner->payouts()->exists();
        abort_if($used, 409, 'Cet établissement a déjà des commandes ou des réservations : passez-le en « Suspendu » au lieu de le supprimer.');

        $partner->delete();

        return response()->json(['message' => 'Établissement supprimé.']);
    }

    /** Commission propre à un vendeur (null : taux global). Ex. 0 % pendant le festival. */
    public function setPartnerCommission(Request $request, Partner $partner): JsonResponse
    {
        $data = $request->validate(['commission_rate' => ['present', 'nullable', 'numeric', 'between:0,50']]);
        $partner->commission_rate = $data['commission_rate'];
        $partner->save();

        return response()->json($partner->makeVisible(Partner::PRIVATE_FIELDS));
    }

    public function cities(): JsonResponse
    {
        return response()->json(City::orderBy('name')->get(['id', 'name', 'is_active']));
    }

    /**
     * Statut (en attente, actif = visible des agents, suspendu) et mention « vérifié sur place »,
     * réglables séparément : un établissement peut être publié avant la visite, sans le badge.
     */
    public function setPartnerStatus(Request $request, Partner $partner): JsonResponse
    {
        $data = $request->validate([
            'status' => ['required_without:verified', Rule::enum(PartnerStatus::class)],
            'verified' => ['required_without:status', 'boolean'],
        ]);

        if (isset($data['status'])) {
            $partner->status = PartnerStatus::from($data['status']);
        }
        if (array_key_exists('verified', $data)) {
            if (! $data['verified']) {
                [$partner->verified_at, $partner->verified_by] = [null, null];
            } elseif (! $partner->verified_at) {
                [$partner->verified_at, $partner->verified_by] = [now(), $request->user()->id];
            }
        }
        $partner->save();

        return response()->json($partner);
    }

    public function payments(Request $request): JsonResponse
    {
        return response()->json(
            Payment::with('payable', 'payouts.partner:id,name')
                ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
                ->latest()->paginate(50)
        );
    }

    public function payouts(Request $request): JsonResponse
    {
        return response()->json(
            Payout::with('partner:id,name', 'source')
                ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
                ->latest()->paginate(50)
        );
    }

    public function retryPayout(Payout $payout): JsonResponse
    {
        abort_unless($payout->status === PayoutStatus::Failed, 409, 'Seuls les reversements en échec peuvent être relancés.');
        $payout->update(['status' => PayoutStatus::Pending]);
        ProcessPayout::dispatch($payout->id);

        return response()->json($payout);
    }

    /**
     * Litige sur une réservation (le client signale un problème au support) :
     *  - hold : bloque le reversement au partenaire tant que le litige est ouvert ;
     *  - pay_partner : litige clos en faveur du partenaire, le reversement part s'il est dû ;
     *  - refund_client : réservation « à rembourser », reversement annulé, paiement à rembourser.
     */
    public function dispute(Request $request, Booking $booking, PayoutRelease $release): JsonResponse
    {
        $data = $request->validate([
            'action' => ['required', Rule::in(['hold', 'pay_partner', 'refund_client'])],
            'reason' => ['required', 'string', 'max:1000'],
        ]);
        $sent = $booking->hasMany(Payout::class, 'source_id')->where('source_type', $booking->getMorphClass())
            // En file, en cours, ou essai interrompu dont le transfert a pu partir : trop tard pour l'annuler
            ->where(fn ($q) => $q->whereIn('status', [PayoutStatus::Pending, PayoutStatus::Processing, PayoutStatus::Sent])->orWhereNotNull('provider_payout_id'))
            ->exists();

        switch ($data['action']) {
            case 'hold':
                abort_if($sent, 409, 'Le reversement est déjà parti : réglez le litige directement avec le partenaire.');
                $booking->update(['disputed_at' => now(), 'dispute_reason' => $data['reason'], 'dispute_resolution' => null]);
                break;

            case 'pay_partner':
                abort_unless($booking->disputed_at, 409, 'Aucun litige ouvert sur cette réservation.');
                $booking->update(['disputed_at' => null, 'dispute_resolution' => 'Partenaire payé : '.$data['reason']]);
                $release->releaseIfDue($booking);
                break;

            case 'refund_client':
                abort_if($sent, 409, 'Le reversement est déjà parti : remboursement à régler avec le partenaire.');
                $payment = $booking->payments()->where('status', PaymentStatus::Approved)->first();
                abort_unless($payment, 409, 'Pas de paiement individuel à rembourser (mission de groupe : à traiter à la main).');
                DB::transaction(function () use ($booking, $payment, $data) {
                    $booking->update(['status' => BookingStatus::ToRefund, 'disputed_at' => null, 'dispute_resolution' => 'Client remboursé : '.$data['reason']]);
                    $payment->update(['refund_reason' => "Litige : {$data['reason']}", 'refund_required_at' => now()]);
                });
                break;
        }

        return response()->json($booking->refresh());
    }

    public function settings(): JsonResponse
    {
        return response()->json([
            'commission_rate' => (float) Setting::get('commission_rate', config('platform.commission.default_rate')),
            'booking_hold_minutes' => Booking::holdMinutes(),
            'payout_trigger' => PayoutRelease::trigger()->value,
            'payout_delay_hours' => PayoutRelease::delayHours(),
            // Commandes à emporter (Vodun Days)
            'online_payment' => Settings::onlinePayment(),
            'service_fee' => Settings::serviceFee(),
            'order_expiry_minutes' => Settings::orderExpiryMinutes(),
            'payout_after_ready_hours' => Settings::payoutAfterReadyHours(),
            'max_pay_on_site_orders' => Settings::maxPayOnSiteOrders(),
        ]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $data = $request->validate([
            'commission_rate' => ['sometimes', 'numeric', 'between:0,50'],
            // Durée du blocage de la chambre pendant le paiement
            'booking_hold_minutes' => ['sometimes', 'integer', 'between:5,60'],
            // Reversement des chambres : dès le paiement, après l'arrivée ou après le départ
            'payout_trigger' => ['sometimes', Rule::enum(PayoutTrigger::class)],
            // Arrivée confirmée automatiquement X heures après le jour d'arrivée, sans litige
            'payout_delay_hours' => ['sometimes', 'integer', 'between:1,168'],
            'online_payment' => ['sometimes', 'boolean'],
            // Frais de service client, seulement sur les paiements en ligne (FCFA)
            'service_fee' => ['sometimes', 'integer', 'between:0,5000'],
            'order_expiry_minutes' => ['sometimes', 'integer', 'between:3,60'],
            // Reversement automatique X heures après « Prête » sans « Récupérée »
            'payout_after_ready_hours' => ['sometimes', 'integer', 'between:1,72'],
            'max_pay_on_site_orders' => ['sometimes', 'integer', 'between:0,10'],
        ]);
        abort_if($data === [], 422, 'Aucun réglage à enregistrer.');
        foreach ($data as $key => $value) {
            Setting::put($key, is_bool($value) ? (int) $value : $value);
        }

        return $this->settings();
    }

    public function reviews(Request $request): JsonResponse
    {
        return response()->json(Review::with('user:id,name', 'partner:id,name')->latest()->paginate(50));
    }

    public function moderateReview(Request $request, Review $review): JsonResponse
    {
        $data = $request->validate(['status' => ['required', Rule::enum(ReviewStatus::class)]]);
        $review->update(['status' => $data['status'], 'moderated_by' => $request->user()->id]);
        Review::refreshPartnerRating($review->partner_id);

        return response()->json($review);
    }

    /** Réservations, chiffre d'affaires, revenus de commission, partenaires actifs (CDC 4.4.5). */
    public function stats(Request $request): JsonResponse
    {
        $from = $request->date('from') ?? now()->subDays(29)->startOfDay();
        $to = $request->date('to') ?? now()->endOfDay();

        $approved = Payment::where('status', PaymentStatus::Approved)->whereBetween('paid_at', [$from, $to]);
        $commission = (int) Payout::whereHas('payment', fn ($q) => $q->where('status', PaymentStatus::Approved)->whereBetween('paid_at', [$from, $to]))->sum('commission_amount');
        $fees = (int) (clone $approved)->sum('provider_fee');

        // Série quotidienne : montant encaissé et commission par jour (graphique du back-office)
        $daily = Payment::where('status', PaymentStatus::Approved)->whereBetween('paid_at', [$from, $to])
            ->with('payouts:id,payment_id,commission_amount')->get(['id', 'amount', 'paid_at'])
            ->groupBy(fn ($p) => $p->paid_at->toDateString());
        $series = [];
        for ($d = $from->copy()->startOfDay(); $d->lte($to); $d->addDay()) {
            $day = $daily->get($d->toDateString(), collect());
            $series[] = [
                'date' => $d->toDateString(),
                'revenue' => (int) $day->sum('amount'),
                'commission' => (int) $day->sum(fn ($p) => $p->payouts->sum('commission_amount')),
            ];
        }

        return response()->json([
            'series' => $series,
            'pending_partners' => Partner::where('status', PartnerStatus::Pending)->count(),
            'period' => ['from' => $from->toDateString(), 'to' => $to->toDateString()],
            'bookings' => Booking::whereBetween('created_at', [$from, $to])->whereNot('status', 'pending_payment')->count(),
            'orders' => Order::whereBetween('created_at', [$from, $to])->whereNot('status', 'pending_payment')->count(),
            'revenue' => (int) (clone $approved)->sum('amount'),
            'commission' => $commission,
            'provider_fees' => $fees,
            'net_margin' => $commission - $fees,
            'active_partners' => Partner::active()->count(),
            'failed_payouts' => Payout::where('status', PayoutStatus::Failed)->count(),
        ]);
    }
}
