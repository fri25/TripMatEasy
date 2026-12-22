<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\OrderPaymentMode;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\PayoutStatus;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Partner;
use App\Models\Payment;
use App\Models\Payout;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Tableau de bord du festival (Vodun Days), jour par jour (heure du Bénin) : commandes,
 * montants, vendeurs actifs, paiements échoués, reversements en échec, « à rembourser ».
 * Les cas à traiter en détail sont dans le bloc « À traiter » (TodoController).
 */
class FestivalController extends Controller
{
    public const START = '2027-01-02';

    public const END = '2027-01-09';

    public function index(Request $request): JsonResponse
    {
        $tz = config('platform.payouts.timezone');
        $today = CarbonImmutable::now($tz)->startOfDay();
        // Par défaut : les jours du festival, ou les 8 derniers jours s'il n'a pas commencé
        $from = $request->date('from', null, $tz)?->toImmutable()
            ?? (CarbonImmutable::parse(self::START, $tz)->lte($today) ? CarbonImmutable::parse(self::START, $tz) : $today->subDays(7));
        $to = $request->date('to', null, $tz)?->toImmutable()
            ?? CarbonImmutable::parse(self::END, $tz)->min($today)->max($from);
        abort_if($from->diffInDays($to) > 62, 422, 'Période trop longue (62 jours au plus).');
        [$start, $end] = [$from->startOfDay()->utc(), $to->endOfDay()->utc()];

        $day = fn ($date) => CarbonImmutable::parse($date)->setTimezone($tz)->toDateString();

        $orders = Order::whereBetween('created_at', [$start, $end])->whereNull('group_booking_id')
            ->get(['id', 'partner_id', 'payment_mode', 'status', 'subtotal', 'service_fee', 'total_amount', 'created_at'])
            ->groupBy(fn (Order $o) => $day($o->created_at));
        $failedPayments = Payment::whereIn('status', [PaymentStatus::Declined, PaymentStatus::Cancelled, PaymentStatus::Failed])
            ->whereBetween('created_at', [$start, $end])->get(['id', 'created_at'])->groupBy(fn ($p) => $day($p->created_at));
        $failedPayouts = Payout::where('status', PayoutStatus::Failed)
            ->whereBetween('updated_at', [$start, $end])->get(['id', 'updated_at'])->groupBy(fn ($p) => $day($p->updated_at));
        $refunds = Payment::whereNotNull('refund_required_at')->whereNull('refunded_at')
            ->whereBetween('refund_required_at', [$start, $end])->get(['id', 'amount', 'refund_required_at'])->groupBy(fn ($p) => $day($p->refund_required_at));

        $days = [];
        for ($d = $from; $d->lte($to); $d = $d->addDay()) {
            $key = $d->toDateString();
            $list = $orders->get($key, collect());
            $kept = $list->whereNotIn('status', [OrderStatus::PendingPayment, OrderStatus::Cancelled, OrderStatus::Refunded]);
            $online = $kept->where('payment_mode', OrderPaymentMode::Online);
            $onSite = $kept->where('payment_mode', OrderPaymentMode::OnSite);

            $days[] = [
                'date' => $key,
                'orders' => $kept->count(),
                'orders_cancelled' => $list->where('status', OrderStatus::Cancelled)->count(),
                'picked_up' => $kept->where('status', OrderStatus::Delivered)->count(),
                'amount_online' => (int) $online->sum('total_amount'),
                'amount_on_site' => (int) $onSite->sum('total_amount'),
                'service_fees' => (int) $online->sum('service_fee'),
                'active_vendors' => $kept->pluck('partner_id')->unique()->count(),
                'failed_payments' => $failedPayments->get($key, collect())->count(),
                'failed_payouts' => $failedPayouts->get($key, collect())->count(),
                'to_refund' => $refunds->get($key, collect())->count(),
                'to_refund_amount' => (int) $refunds->get($key, collect())->sum('amount'),
            ];
        }

        $sum = fn (string $k) => array_sum(array_column($days, $k));

        return response()->json([
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
            'days' => $days,
            'totals' => [
                'orders' => $sum('orders'),
                'picked_up' => $sum('picked_up'),
                'amount_online' => $sum('amount_online'),
                'amount_on_site' => $sum('amount_on_site'),
                'service_fees' => $sum('service_fees'),
                'failed_payments' => $sum('failed_payments'),
                'failed_payouts' => $sum('failed_payouts'),
                'to_refund' => $sum('to_refund'),
            ],
            // En ce moment
            'now' => [
                'vendors_open' => Partner::active()->eateries()->where('is_open', true)->count(),
                'vendors_total' => Partner::active()->eateries()->count(),
                'orders_in_progress' => Order::whereIn('status', [OrderStatus::Received, OrderStatus::PayOnSite, OrderStatus::Preparing, OrderStatus::Ready])->count(),
                // Prêtes depuis plus d'une heure : client injoignable ? à vérifier avec le vendeur
                'ready_waiting' => Order::where('status', OrderStatus::Ready)->where('ready_at', '<', now()->subHour())->count(),
            ],
        ]);
    }
}
