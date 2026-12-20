<?php

namespace App\Http\Controllers\Api\Agent;

use App\Enums\BookingStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Exceptions\PaymentGatewayException;
use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\GroupBooking;
use App\Models\Order;
use App\Models\Payment;
use App\Services\Payments\PaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * Lance un paiement Mobile Money pour une réservation, une commande ou une mission de groupe.
 */
class PaymentController extends Controller
{
    public function store(Request $request, PaymentService $payments): JsonResponse
    {
        $data = $request->validate([
            'payable_type' => ['required', Rule::in(['booking', 'order', 'group_booking'])],
            'payable_id' => ['required', 'integer'],
            'method' => ['required', Rule::in([PaymentMethod::MtnMomo->value, PaymentMethod::MoovMoney->value])],
            'phone' => ['required', 'regex:/^\+229\d{8,10}$/'],
        ]);
        $user = $request->user();

        $payable = match ($data['payable_type']) {
            'booking' => Booking::where('user_id', $user->id)->findOrFail($data['payable_id']),
            'order' => Order::where('user_id', $user->id)->findOrFail($data['payable_id']),
            'group_booking' => GroupBooking::where('structure_id', $user->structure_id)->findOrFail($data['payable_id']),
        };
        abort_if($payable->payments()->where('status', 'approved')->exists(), 409, 'Déjà payé.');
        if ($payable instanceof Booking) {
            $this->holdRoomDuringPayment($payable);
        }

        try {
            $payment = $payments->initiate($payable, PaymentMethod::from($data['method']), $data['phone'], $user);
        } catch (PaymentGatewayException $e) {
            return response()->json(['message' => $e->getMessage()], 503);
        }

        return response()->json($payment, 201);
    }

    /**
     * Une réservation ne se paie que pendant son délai de blocage. Chaque essai de paiement
     * prolonge le blocage (le temps de valider sur le téléphone), dans la limite de quelques
     * essais pour qu'une chambre ne reste pas bloquée indéfiniment.
     */
    private function holdRoomDuringPayment(Booking $booking): void
    {
        DB::transaction(function () use ($booking) {
            $booking = Booking::lockForUpdate()->findOrFail($booking->id);

            abort_if($booking->status !== BookingStatus::PendingPayment || $booking->isHoldExpired(), 409,
                'Le délai de paiement de cette réservation est dépassé : la chambre a été libérée. Refaites la réservation.');
            // Les échecs techniques (agrégateur injoignable) ne comptent pas comme essais
            abort_if($booking->payments()->where('status', '!=', PaymentStatus::Failed)->count() >= config('platform.bookings.max_payment_attempts'), 429,
                'Trop d\'essais de paiement pour cette réservation. Refaites la réservation.');

            if ($booking->group_booking_id === null) {
                $booking->update(['expires_at' => max($booking->expires_at, now()->addMinutes(Booking::holdMinutes()))]);
            }
        });
    }

    /** Interrogé par la PWA en attendant la confirmation sur le téléphone. */
    public function show(Request $request, Payment $payment): JsonResponse
    {
        abort_unless($payment->payer_id === $request->user()->id, 404);

        return response()->json($payment->only('reference', 'status', 'amount', 'paid_at'));
    }
}
