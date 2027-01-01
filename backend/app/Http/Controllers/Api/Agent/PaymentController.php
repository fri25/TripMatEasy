<?php

namespace App\Http\Controllers\Api\Agent;

use App\Enums\BookingStatus;
use App\Enums\OrderPaymentMode;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Exceptions\PaymentGatewayException;
use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\GroupBooking;
use App\Models\Order;
use App\Models\Payment;
use App\Services\Payments\PaymentService;
use App\Support\Settings;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Throwable;
use App\Support\Phone;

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
            'method' => ['required', Rule::in(array_map(fn (PaymentMethod $m) => $m->value, PaymentMethod::forCustomers()))],
            // Mobile Money : numéro béninois obligatoire. Carte : numéro facultatif, international accepté.
            'phone' => ['required_unless:method,card', 'nullable', 'regex:/^\+\d{8,15}$/'],
        ], ['method.in' => 'Moyen de paiement indisponible.']);
        if ($data['method'] !== PaymentMethod::Card->value && ! Phone::isValid($data['phone'] ?? null)) {
            throw ValidationException::withMessages(['phone' => 'Numéro Mobile Money béninois attendu (+229 01…).']);
        }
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
        if ($payable instanceof Order) {
            $this->keepOrderOpenDuringPayment($payable);
        }

        try {
            $payment = $payments->initiate($payable, PaymentMethod::from($data['method']), $data['phone'] ?? null, $user);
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

    /**
     * Une commande se paie en ligne seulement si elle attend son paiement dans le délai.
     * Chaque essai laisse le temps de valider sur le téléphone, dans la limite de 3 essais.
     */
    private function keepOrderOpenDuringPayment(Order $order): void
    {
        DB::transaction(function () use ($order) {
            $order = Order::lockForUpdate()->findOrFail($order->id);

            abort_if($order->payment_mode === OrderPaymentMode::OnSite, 409, 'Cette commande se paie sur place, au vendeur.');
            abort_if($order->status !== OrderStatus::PendingPayment || $order->isPaymentExpired(), 409,
                'Le délai de paiement de cette commande est dépassé. Refaites la commande.');
            abort_if($order->payments()->where('status', '!=', PaymentStatus::Failed)->count() >= 3, 429,
                'Trop d\'essais de paiement pour cette commande. Refaites la commande.');

            if ($order->group_booking_id === null) {
                $order->update(['expires_at' => max($order->expires_at, now()->addMinutes(Settings::orderExpiryMinutes()))]);
            }
        });
    }

    /** Moyens de paiement proposés (la carte seulement si elle est activée). */
    /** Public : le site propose ou non le paiement en ligne. */
    public function options(): JsonResponse
    {
        return response()->json(['online' => Settings::onlinePayment()]);
    }

    public function methods(): JsonResponse
    {
        return response()->json(array_map(fn (PaymentMethod $m) => ['value' => $m->value, 'label' => $m->label()], PaymentMethod::forCustomers()));
    }

    /**
     * Interrogé par la PWA en attendant la confirmation (téléphone ou retour de la page carte).
     * Si le webhook tarde, l'état est relu chez l'agrégateur, au plus une fois toutes les 20 s.
     */
    public function show(Request $request, Payment $payment, PaymentService $payments): JsonResponse
    {
        abort_unless($payment->payer_id === $request->user()->id, 404);

        if ($payment->status === PaymentStatus::Pending && $payment->provider_transaction_id
            && $payment->created_at->lt(now()->subSeconds(15))
            && Cache::add("payment-sync:{$payment->id}", true, 20)) {
            try {
                $payments->syncWithGateway($payment->provider_transaction_id);
                $payment->refresh();
            } catch (Throwable) {
                // agrégateur injoignable : le webhook et la réconciliation prendront le relais
            }
        }

        return response()->json($payment->only('reference', 'status', 'amount', 'paid_at'));
    }
}
