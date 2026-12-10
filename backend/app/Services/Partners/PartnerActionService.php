<?php

namespace App\Services\Partners;

use App\Enums\BookingStatus;
use App\Enums\OrderStatus;
use App\Models\Booking;
use App\Models\GroupBooking;
use App\Models\Order;
use App\Models\Partner;
use App\Services\Notifications\NotificationService;
use Illuminate\Support\Facades\DB;

/**
 * Actions d'un partenaire, quel que soit le canal : tableau de bord, bouton WhatsApp,
 * réponse « OK » ou lien signé reçu par SMS (CDC 4.3.4 : confirmation en un clic).
 */
class PartnerActionService
{
    /** Étapes d'une commande : reçue → en préparation → prête → livrée. */
    public const ORDER_STEPS = [
        'received' => OrderStatus::Preparing,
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
            $fresh->update(['status' => $next, 'status_changed_at' => now()]);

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
