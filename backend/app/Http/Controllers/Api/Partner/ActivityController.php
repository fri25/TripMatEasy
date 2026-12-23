<?php

namespace App\Http\Controllers\Api\Partner;

use App\Enums\BookingStatus;
use App\Enums\OrderStatus;
use App\Models\Booking;
use App\Models\Order;
use App\Services\Partners\PartnerActionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Réservations, commandes et paiements reçus côté partenaire (CDC 4.3.4 et 4.3.5).
 * Les mêmes actions sont accessibles depuis les liens envoyés par WhatsApp/SMS.
 */
class ActivityController extends PartnerController
{
    public function bookings(Request $request): JsonResponse
    {
        return response()->json(
            $this->partner($request)->hasMany(Booking::class)->getQuery()
                ->whereNot('status', BookingStatus::PendingPayment)
                ->with('roomType:id,name')->latest('check_in')->paginate(30)
        );
    }

    /** Confirmation en un clic (même action que le bouton WhatsApp). */
    public function confirmBooking(Request $request, Booking $booking, PartnerActionService $actions): JsonResponse
    {
        abort_unless($booking->partner_id === $this->partner($request)->id, 404);
        abort_unless($actions->confirmBooking($booking), 409, 'Réservation non confirmable.');

        return response()->json($booking->refresh());
    }

    /** Le client est arrivé (bouton « Client arrivé ») : sa part est alors reversée. */
    public function checkIn(Request $request, Booking $booking, PartnerActionService $actions): JsonResponse
    {
        abort_unless($booking->partner_id === $this->partner($request)->id, 404);
        abort_unless($actions->checkIn($booking), 409, 'Arrivée impossible à enregistrer : réservation non payée, déjà enregistrée, ou date d\'arrivée pas encore atteinte.');

        return response()->json($booking->refresh());
    }

    public function orders(Request $request): JsonResponse
    {
        return response()->json(
            $this->partner($request)->hasMany(Order::class)->getQuery()
                ->whereNot('status', OrderStatus::PendingPayment)
                ->with('items')->latest()->paginate(30)
        );
    }

    /** Suivi : reçue → en préparation → prête → livrée. */
    public function updateOrderStatus(Request $request, Order $order, PartnerActionService $actions): JsonResponse
    {
        abort_unless($order->partner_id === $this->partner($request)->id, 404);
        $data = $request->validate(['status' => ['required', Rule::in([
            OrderStatus::Preparing->value, OrderStatus::Ready->value, OrderStatus::Delivered->value,
        ])]]);
        abort_unless($actions->advanceOrder($order, OrderStatus::from($data['status'])), 409, 'Étape non permise.');

        return response()->json($order->refresh());
    }

    public function payouts(Request $request): JsonResponse
    {
        $payouts = $this->partner($request)->payouts()->latest()->paginate(30);

        return response()->json([
            'totals' => $this->partner($request)->payouts()->where('status', 'sent')
                ->selectRaw('COALESCE(SUM(gross_amount),0) gross, COALESCE(SUM(commission_amount),0) commission, COALESCE(SUM(net_amount),0) net')
                ->first(),
            'payouts' => $payouts,
        ]);
    }
}
