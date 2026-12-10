<?php

namespace App\Http\Controllers\Api\Agent;

use App\Enums\PaymentMethod;
use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\GroupBooking;
use App\Models\Order;
use App\Models\Payment;
use App\Services\Payments\PaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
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

        $payment = $payments->initiate($payable, PaymentMethod::from($data['method']), $data['phone'], $user);

        return response()->json($payment, 201);
    }

    /** Interrogé par la PWA en attendant la confirmation sur le téléphone. */
    public function show(Request $request, Payment $payment): JsonResponse
    {
        abort_unless($payment->payer_id === $request->user()->id, 404);

        return response()->json($payment->only('reference', 'status', 'amount', 'paid_at'));
    }
}
