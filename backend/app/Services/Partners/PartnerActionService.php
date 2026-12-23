<?php

namespace App\Services\Partners;

use App\Enums\BookingStatus;
use App\Enums\OrderStatus;
use App\Models\Booking;
use App\Models\GroupBooking;
use App\Models\Order;
use App\Models\Partner;
use App\Services\Notifications\NotificationService;
use App\Services\Payments\PayoutRelease;
use Illuminate\Support\Facades\DB;

/**
 * Actions d'un partenaire, quel que soit le canal : tableau de bord, bouton WhatsApp,
 * réponse « OK » ou lien signé reçu par SMS (CDC 4.3.4 : confirmation en un clic).
 */
class PartnerActionService
{
    /** Étapes : payée (ou à payer sur place) → en préparation → prête → récupérée (ou livrée). */
    public const ORDER_STEPS = [
        'received' => OrderStatus::Preparing,
        'pay_on_site' => OrderStatus::Preparing,
        'preparing' => OrderStatus::Ready,
        'ready' => OrderStatus::Delivered,
    ];

    public function __construct(private readonly NotificationService $notifications) {}

    /** @return bool false si la réservation n'est plus à confirmer (déjà faite, annulée…) */
    public function confirmBooking(Booking $booking): bool
    {
        $done = DB::transaction(function () use ($booking) {
            $fresh = Booking::lockForUpdate()->find($booking->id);
            if ($fresh?->status !== BookingStatus::Paid) {
                return false;
            }
            $fresh->update(['status' => BookingStatus::Confirmed, 'confirmed_at' => now()]);

            return true;
        });

        if ($done) {
            $this->notifications->bookingConfirmed($booking->refresh());
        }

        return $done;
    }

    /**
     * Le client est arrivé : déclenche le reversement si le réglage est « après l'arrivée ».
     * Possible à partir du jour d'arrivée (heure du Bénin), une seule fois. Une réservation
     * payée mais pas encore confirmée l'est du même coup.
     *
     * @return bool false si l'arrivée ne peut pas (ou plus) être enregistrée
     */
    public function checkIn(Booking $booking): bool
    {
        $done = DB::transaction(function () use ($booking) {
            $fresh = Booking::lockForUpdate()->find($booking->id);
            $today = now(config('platform.payouts.timezone'))->toDateString();
            if (! $fresh || $fresh->checked_in_at
                || ! in_array($fresh->status, [BookingStatus::Paid, BookingStatus::Confirmed], true)
                || $fresh->check_in->toDateString() > $today) {
                return false;
            }
            $fresh->update([
                'checked_in_at' => now(), 'checked_in_by' => 'partner',
                'status' => BookingStatus::Confirmed, 'confirmed_at' => $fresh->confirmed_at ?? now(),
            ]);

            return true;
        });

        if ($done) {
            app(PayoutRelease::class)->releaseIfDue($booking);
        }

        return $done;
    }

    /** Confirme toutes les chambres d'une mission de groupe chez un même hôtel. */
    public function confirmGroup(GroupBooking $mission, Partner $partner): int
    {
        return $mission->bookings()->where('partner_id', $partner->id)->where('status', BookingStatus::Paid)->get()
            ->filter(fn (Booking $b) => $this->confirmBooking($b))
            ->count();
    }

    /** Passe la commande à l'étape suivante (ou à l'étape demandée si elle est permise). */
    public function advanceOrder(Order $order, ?OrderStatus $target = null): ?OrderStatus
    {
        $next = DB::transaction(function () use ($order, $target) {
            $fresh = Order::lockForUpdate()->find($order->id);
            $next = self::ORDER_STEPS[$fresh->status->value] ?? null;
            if (! $next || ($target && ! $this->reachable($fresh->status, $target))) {
                return null;
            }
            $next = $target ?? $next;
            $fresh->update(array_filter([
                'status' => $next, 'status_changed_at' => now(),
                // « Prête » : départ du délai de reversement automatique ; « Récupérée » : retrait
                'ready_at' => $next === OrderStatus::Ready ? now() : null,
                'picked_up_at' => $next === OrderStatus::Delivered ? now() : null,
            ]));

            return $next;
        });

        if ($next) {
            $this->notifications->orderStatusChanged($order->refresh());
        }

        return $next;
    }

    private function reachable(OrderStatus $from, OrderStatus $to): bool
    {
        $order = array_keys(self::ORDER_STEPS + ['delivered' => null]);

        return array_search($to->value, $order, true) > array_search($from->value, $order, true);
    }
}
