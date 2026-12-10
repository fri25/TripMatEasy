<?php

namespace App\Http\Controllers\Api\Agent;

use App\Enums\FulfillmentMode;
use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\Partner;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        return response()->json($request->user()->orders()->with('partner:id,name,slug', 'items')->latest()->get());
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'partner_id' => ['required', 'exists:partners,id'],
            'fulfillment' => ['required', Rule::enum(FulfillmentMode::class)],
            'delivery_booking_id' => ['nullable', 'required_if:fulfillment,delivery', 'exists:bookings,id'],
            'note' => ['nullable', 'string', 'max:255'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.menu_item_id' => ['required', 'integer'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:50'],
        ]);

        $partner = Partner::active()->eateries()->findOrFail($data['partner_id']);
        $fulfillment = FulfillmentMode::from($data['fulfillment']);
        if ($fulfillment === FulfillmentMode::Delivery && ! $partner->delivers_to_hotel) {
            throw ValidationException::withMessages(['fulfillment' => 'Cet établissement ne livre pas.']);
        }
        if (isset($data['delivery_booking_id'])) {
            abort_unless($request->user()->bookings()->whereKey($data['delivery_booking_id'])->exists(), 422, 'Réservation inconnue.');
        }

        $menu = MenuItem::where('partner_id', $partner->id)->where('is_available', true)
            ->whereIn('id', array_column($data['items'], 'menu_item_id'))->get()->keyBy('id');

        $order = DB::transaction(function () use ($data, $partner, $fulfillment, $menu, $request) {
            $lines = collect($data['items'])->map(function ($line) use ($menu) {
                $item = $menu->get($line['menu_item_id']) ?? throw ValidationException::withMessages(['items' => 'Un plat n\'est plus disponible.']);

                return ['menu_item_id' => $item->id, 'name' => $item->name, 'unit_price' => $item->price, 'quantity' => $line['quantity'], 'total' => $item->price * $line['quantity']];
            });
            $subtotal = $lines->sum('total');
            $fee = $fulfillment === FulfillmentMode::Delivery ? $partner->delivery_fee : 0;

            $order = Order::create([
                'user_id' => $request->user()->id,
                'partner_id' => $partner->id,
                'fulfillment' => $fulfillment,
                'delivery_booking_id' => $data['delivery_booking_id'] ?? null,
                'note' => $data['note'] ?? null,
                'subtotal' => $subtotal,
                'delivery_fee' => $fee,
                'total_amount' => $subtotal + $fee,
                'status' => OrderStatus::PendingPayment,
            ]);
            $order->items()->createMany($lines->all());

            return $order;
        });

        return response()->json($order->load('items'), 201);
    }

    public function show(Request $request, Order $order): JsonResponse
    {
        abort_unless($order->user_id === $request->user()->id, 404);

        return response()->json($order->load('partner', 'items', 'payments'));
    }
}
