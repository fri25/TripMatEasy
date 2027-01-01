<?php

namespace App\Http\Controllers\Api\Agent;

use App\Enums\FulfillmentMode;
use App\Enums\OrderPaymentMode;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Partner;
use App\Services\Orders\OrderService;
use App\Support\Settings;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        return response()->json($request->user()->orders()->with('partner:id,name,slug', 'items')->latest()->get());
    }

    public function store(Request $request, OrderService $orders): JsonResponse
    {
        $data = $request->validate([
            'partner_id' => ['required', 'exists:partners,id'],
            'fulfillment' => ['nullable', Rule::enum(FulfillmentMode::class)],
            // Paiement en ligne (MoMo, Moov, carte) ou au vendeur, au retrait
            'payment_mode' => ['nullable', Rule::enum(OrderPaymentMode::class)],
            'delivery_booking_id' => ['nullable', 'required_if:fulfillment,delivery', 'exists:bookings,id'],
            'note' => ['nullable', 'string', 'max:255'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.menu_item_id' => ['required', 'integer'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:50'],
        ]);

        $partner = Partner::active()->eateries()->findOrFail($data['partner_id']);
        $fulfillment = FulfillmentMode::from($data['fulfillment'] ?? FulfillmentMode::Pickup->value);
        $mode = OrderPaymentMode::from($data['payment_mode'] ?? (Settings::onlinePayment() ? OrderPaymentMode::Online : OrderPaymentMode::OnSite)->value);
        if ($mode === OrderPaymentMode::Online && ! Settings::onlinePayment()) {
            throw ValidationException::withMessages(['payment_mode' => 'Le paiement en ligne n\'est pas disponible : choisissez « À emporter » et payez le vendeur sur place. Rechargez la page si besoin.']);
        }
        if ($fulfillment === FulfillmentMode::Delivery && ! $partner->delivers_to_hotel) {
            throw ValidationException::withMessages(['fulfillment' => 'Cet établissement ne livre pas.']);
        }
        if ($fulfillment === FulfillmentMode::Delivery && $mode === OrderPaymentMode::OnSite) {
            throw ValidationException::withMessages(['payment_mode' => 'Le paiement sur place est réservé aux commandes à emporter.']);
        }
        $booking = null;
        if (isset($data['delivery_booking_id'])) {
            $booking = $request->user()->bookings()->whereKey($data['delivery_booking_id'])->first();
            abort_unless($booking, 422, 'Réservation inconnue.');
        }

        $order = $orders->place($request->user(), $partner, $fulfillment, $mode, $data['items'], $data['note'] ?? null, $booking);

        return response()->json($order, 201);
    }

    /** Montant des frais de service, affiché au client avant de commander. */
    public function fees(OrderService $orders): JsonResponse
    {
        return response()->json(['service_fee' => $orders->serviceFee(), 'expiry_minutes' => Settings::orderExpiryMinutes()]);
    }

    /** Annulation par le client, avant « en préparation ». */
    public function cancel(Request $request, Order $order, OrderService $orders): JsonResponse
    {
        abort_unless($order->user_id === $request->user()->id, 404);
        abort_unless($orders->cancelByCustomer($order), 409, 'Cette commande est déjà en préparation : elle ne peut plus être annulée. Contactez le vendeur.');

        return response()->json($order->refresh()->load('partner', 'items'));
    }

    public function show(Request $request, Order $order): JsonResponse
    {
        abort_unless($order->user_id === $request->user()->id, 404);

        return response()->json($order->load('partner:id,name,slug,phone,whatsapp,district,address,latitude,longitude', 'items', 'payments:id,payable_id,payable_type,reference,status,amount,paid_at,refund_required_at'));
    }
}
