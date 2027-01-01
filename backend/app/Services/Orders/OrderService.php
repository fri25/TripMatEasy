<?php

namespace App\Services\Orders;

use App\Enums\FulfillmentMode;
use App\Enums\OrderPaymentMode;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Booking;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\Partner;
use App\Models\Payment;
use App\Models\User;
use App\Services\Notifications\NotificationService;
use App\Support\Settings;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Commandes de repas : création (numéro de retrait, frais, expiration), annulation par le
 * client et expiration des commandes non payées.
 */
class OrderService
{
    public function __construct(private readonly NotificationService $notifications) {}

    /**
     * @param  list<array{menu_item_id: int, quantity: int}>  $lines
     */
    public function place(User $user, Partner $partner, FulfillmentMode $fulfillment, OrderPaymentMode $mode, array $lines,
        ?string $note = null, ?Booking $deliveryBooking = null): Order
    {
        if (! $partner->is_open) {
            throw ValidationException::withMessages(['partner_id' => 'Ce vendeur est fermé pour le moment.']);
        }
        if ($mode === OrderPaymentMode::OnSite) {
            $this->guardPayOnSite($user);
        }

        $order = DB::transaction(function () use ($user, $partner, $fulfillment, $mode, $lines, $note, $deliveryBooking) {
            // Verrou sur le vendeur : les numéros de retrait du jour sont attribués un par un
            $partner = Partner::lockForUpdate()->findOrFail($partner->id);

            $menu = MenuItem::where('partner_id', $partner->id)->where('is_available', true)
                ->whereIn('id', array_column($lines, 'menu_item_id'))->get()->keyBy('id');
            $items = collect($lines)->map(function ($line) use ($menu) {
                $item = $menu->get($line['menu_item_id']) ?? throw ValidationException::withMessages(['items' => 'Un plat n\'est plus disponible (épuisé).']);

                return ['menu_item_id' => $item->id, 'name' => $item->name, 'unit_price' => $item->price, 'quantity' => $line['quantity'], 'total' => $item->price * $line['quantity']];
            });

            $subtotal = (int) $items->sum('total');
            $deliveryFee = $fulfillment === FulfillmentMode::Delivery ? (int) $partner->delivery_fee : 0;
            $serviceFee = $mode === OrderPaymentMode::Online ? $this->serviceFee() : 0;
            [$day, $number, $code] = $this->nextPickupCode($partner);

            $order = Order::create([
                'user_id' => $user->id,
                'partner_id' => $partner->id,
                'fulfillment' => $fulfillment,
                'payment_mode' => $mode,
                'delivery_booking_id' => $deliveryBooking?->id,
                'note' => $note,
                'subtotal' => $subtotal,
                'delivery_fee' => $deliveryFee,
                'service_fee' => $serviceFee,
                'total_amount' => $subtotal + $deliveryFee + $serviceFee,
                'status' => $mode === OrderPaymentMode::OnSite ? OrderStatus::PayOnSite : OrderStatus::PendingPayment,
                'status_changed_at' => now(),
                'expires_at' => $mode === OrderPaymentMode::Online ? now()->addMinutes(Settings::orderExpiryMinutes()) : null,
            ]);
            // Hors fillable : attribués seulement ici, sous verrou
            $order->forceFill(['pickup_day' => $day, 'pickup_number' => $number, 'pickup_code' => $code])->save();
            $order->items()->createMany($items->all());

            return $order;
        });

        // Payer sur place : le vendeur est prévenu tout de suite (en ligne : après le paiement)
        if ($mode === OrderPaymentMode::OnSite) {
            $this->notifications->orderPaid($order);
        }

        return $order->load('items');
    }

    /** Frais de service : arrondis à l'entier, jamais négatifs. */
    public function serviceFee(): int
    {
        return max(0, Settings::serviceFee());
    }

    /**
     * Numéro de retrait du jour (heure du Bénin) pour ce vendeur : A-001 … A-999, puis B-001…
     * Appelé sous verrou du vendeur ; la contrainte unique (vendeur, jour, numéro) garantit
     * qu'aucun doublon ne peut être enregistré.
     *
     * @return array{0: string, 1: int, 2: string}
     */
    public function nextPickupCode(Partner $partner): array
    {
        $day = now(config('platform.payouts.timezone'))->toDateString();
        $number = (int) Order::where('partner_id', $partner->id)->whereDate('pickup_day', $day)->max('pickup_number') + 1;

        return [$day, $number, self::formatPickupCode($number)];
    }

    public static function formatPickupCode(int $number): string
    {
        $letter = chr(ord('A') + intdiv($number - 1, 999) % 26);

        return sprintf('%s-%03d', $letter, ($number - 1) % 999 + 1);
    }

    /**
     * Annulation par le client, possible avant « en préparation ». Une commande déjà payée en
     * ligne passe « à rembourser » (alerte admin) ; ses reversements programmés sont annulés.
     *
     * @return bool false si la commande n'est plus annulable
     */
    public function cancelByCustomer(Order $order): bool
    {
        $refund = null;
        $done = DB::transaction(function () use ($order, &$refund) {
            $fresh = Order::lockForUpdate()->find($order->id);
            if (! $fresh || ! $fresh->status->isCancellableByCustomer()) {
                return false;
            }
            $wasPaid = $fresh->status === OrderStatus::Received;
            $fresh->update([
                'status' => OrderStatus::Cancelled, 'status_changed_at' => now(),
                'cancelled_at' => now(), 'cancellation_reason' => 'Annulée par le client',
            ]);
            if ($wasPaid) {
                $refund = $fresh->payments()->where('status', PaymentStatus::Approved)->whereNull('refund_required_at')->lockForUpdate()->first();
                $refund?->update(['refund_reason' => "Commande {$fresh->reference} annulée par le client avant préparation.", 'refund_required_at' => now()]);
            }

            return true;
        });

        if ($refund instanceof Payment) {
            $this->notifications->alertAdmin(
                "À REMBOURSER : {$refund->amount} {$refund->currency} payés par {$refund->payer_phone} (paiement {$refund->reference}). {$refund->refund_reason}"
            );
        }
        if ($done) {
            $this->notifications->orderCancelled($order->refresh());
        }

        return $done;
    }

    /**
     * Tâche planifiée : commandes non payées dans le délai → annulées. Les anciennes commandes
     * sans expires_at gardent la règle d'avant (30 min). Un paiement qui arrive ensuite passe
     * « à rembourser » (Order::markAsPaid).
     */
    public function expireUnpaid(): int
    {
        return Order::where('status', OrderStatus::PendingPayment)
            ->whereNull('group_booking_id')
            ->where(fn ($q) => $q->where('expires_at', '<', now())
                ->orWhere(fn ($q) => $q->whereNull('expires_at')->where('created_at', '<', now()->subMinutes(30))))
            ->update([
                'status' => OrderStatus::Cancelled, 'status_changed_at' => now(),
                'cancelled_at' => now(), 'cancellation_reason' => Order::EXPIRY_REASON,
            ]);
    }

    /** Anti-abus : au plus N commandes « payer sur place » en cours par compte (donc par numéro). */
    private function guardPayOnSite(User $user): void
    {
        $online = Settings::onlinePayment();
        // Seul moyen de commander : au moins une commande reste toujours possible
        $max = max($online ? 0 : 1, Settings::maxPayOnSiteOrders());
        $open = Order::where('user_id', $user->id)
            ->where('payment_mode', OrderPaymentMode::OnSite)
            ->whereIn('status', [OrderStatus::PayOnSite, OrderStatus::Preparing, OrderStatus::Ready])
            ->count();
        if ($open >= $max) {
            throw ValidationException::withMessages(['payment_mode' => "Vous avez déjà {$open} commande(s) à payer sur place en cours. Récupérez-les".($online ? ' ou payez en ligne.' : ' avant d\'en passer une autre.')]);
        }
    }
}
