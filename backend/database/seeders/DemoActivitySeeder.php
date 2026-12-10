<?php

namespace Database\Seeders;

use App\Enums\BookingStatus;
use App\Enums\FulfillmentMode;
use App\Enums\OrderStatus;
use App\Enums\PartnerStatus;
use App\Enums\PartnerType;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\PayoutStatus;
use App\Enums\UserRole;
use App\Models\Booking;
use App\Models\City;
use App\Models\Order;
use App\Models\Partner;
use App\Models\Payment;
use App\Models\Payout;
use App\Models\Review;
use App\Models\User;
use App\Services\Payments\CommissionCalculator;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Seeder;

/**
 * Activité fictive des 30 derniers jours pour voir les tableaux de bord remplis
 * (local uniquement, jamais en test ni en production).
 */
class DemoActivitySeeder extends Seeder
{
    public function run(CommissionCalculator $commission): void
    {
        mt_srand(42);
        $agent = User::where('phone', '+22990000001')->firstOrFail();
        $hotel = Partner::where('slug', 'hotel-demo-pendjari')->firstOrFail();
        $maquis = Partner::where('slug', 'maquis-demo')->firstOrFail();
        $rooms = $hotel->roomTypes()->get();
        $dishes = $maquis->menuItems()->get();

        foreach (range(28, 1) as $daysAgo) {
            if (mt_rand(0, 9) < 3) {
                continue; // quelques jours sans activité
            }
            $paidAt = CarbonImmutable::now()->subDays($daysAgo)->setTime(mt_rand(8, 20), mt_rand(0, 59));

            $room = $rooms->random();
            $nights = mt_rand(1, 4);
            $checkIn = $paidAt->addDays(mt_rand(0, 3))->startOfDay();
            $booking = Booking::create([
                'user_id' => $agent->id, 'partner_id' => $hotel->id, 'room_type_id' => $room->id,
                'check_in' => $checkIn, 'check_out' => $checkIn->addDays($nights), 'nights' => $nights, 'rooms' => 1,
                'unit_price' => $room->price_per_night, 'total_amount' => $room->price_per_night * $nights,
                'guest_name' => $agent->name, 'guest_phone' => $agent->phone,
                'status' => $checkIn->addDays($nights)->isPast() ? BookingStatus::Completed : BookingStatus::Confirmed,
            ]);
            $this->pay($booking, $hotel, $paidAt, $commission, $daysAgo === 6 ? PayoutStatus::Failed : PayoutStatus::Sent);

            if (mt_rand(0, 1)) {
                $lines = $dishes->random(mt_rand(1, 2))->map(fn ($d) => ['menu_item_id' => $d->id, 'name' => $d->name, 'unit_price' => $d->price, 'quantity' => $q = mt_rand(1, 3), 'total' => $d->price * $q]);
                $subtotal = $lines->sum('total');
                $order = Order::create([
                    'user_id' => $agent->id, 'partner_id' => $maquis->id, 'fulfillment' => FulfillmentMode::Delivery,
                    'delivery_booking_id' => $booking->id, 'subtotal' => $subtotal, 'delivery_fee' => $maquis->delivery_fee,
                    'total_amount' => $subtotal + $maquis->delivery_fee, 'status' => OrderStatus::Delivered, 'status_changed_at' => $paidAt,
                ]);
                $order->items()->createMany($lines->all());
                $this->pay($order, $maquis, $paidAt->addHours(2), $commission, PayoutStatus::Sent);
            }
        }

        // À traiter aujourd'hui : une réservation payée à confirmer et une commande reçue
        $room = $rooms->first();
        $todo = Booking::create([
            'user_id' => $agent->id, 'partner_id' => $hotel->id, 'room_type_id' => $room->id,
            'check_in' => today()->addDays(2), 'check_out' => today()->addDays(4), 'nights' => 2, 'rooms' => 1,
            'unit_price' => $room->price_per_night, 'total_amount' => $room->price_per_night * 2,
            'guest_name' => $agent->name, 'guest_phone' => $agent->phone, 'status' => BookingStatus::Paid,
        ]);
        $this->pay($todo, $hotel, CarbonImmutable::now()->subMinutes(15), $commission, PayoutStatus::Sent);

        $dish = $dishes->first();
        $live = Order::create([
            'user_id' => $agent->id, 'partner_id' => $maquis->id, 'fulfillment' => FulfillmentMode::Pickup,
            'subtotal' => $dish->price * 2, 'total_amount' => $dish->price * 2, 'status' => OrderStatus::Received, 'status_changed_at' => now(),
        ]);
        $live->items()->create(['menu_item_id' => $dish->id, 'name' => $dish->name, 'unit_price' => $dish->price, 'quantity' => 2, 'total' => $dish->price * 2]);
        $this->pay($live, $maquis, CarbonImmutable::now()->subMinutes(5), $commission, PayoutStatus::Sent);

        // Avis d'agents ayant payé
        $comments = ['Chambre propre, groupe électrogène efficace.', 'Accueil correct, Wi-Fi un peu lent.', 'Très bien pour une mission, je recommande.'];
        Booking::where('status', BookingStatus::Completed)->limit(3)->get()->each(function (Booking $b, int $i) use ($comments) {
            $b->review()->create(['user_id' => $b->user_id, 'partner_id' => $b->partner_id, 'rating' => [5, 3, 4][$i], 'comment' => $comments[$i]]);
        });
        Review::refreshPartnerRating($hotel->id);

        // Un établissement en attente de vérification sur place
        $owner = User::firstOrCreate(['phone' => '+22990000004'], ['name' => 'Propriétaire en attente', 'role' => UserRole::Partner]);
        Partner::firstOrCreate(['slug' => 'auberge-demo-en-attente'], [
            'owner_id' => $owner->id, 'city_id' => City::where('slug', 'tanguieta')->value('id'), 'type' => PartnerType::Hotel,
            'name' => 'Auberge démo (en attente)', 'district' => 'Marché', 'phone' => $owner->phone,
            'payout_phone' => $owner->phone, 'payout_method' => PaymentMethod::MoovMoney,
        ])->forceFill(['status' => PartnerStatus::Pending])->save();
    }

    private function pay(Model $payable, Partner $partner, CarbonImmutable $paidAt, CommissionCalculator $commission, PayoutStatus $payoutStatus): void
    {
        $amount = (int) $payable->total_amount;
        $payment = $payable->payments()->create([
            'payer_id' => $payable->user_id, 'amount' => $amount, 'method' => mt_rand(0, 2) ? PaymentMethod::MtnMomo : PaymentMethod::MoovMoney,
            'payer_phone' => '+22990000001', 'provider' => 'fake', 'provider_transaction_id' => 'demo_tx_'.uniqid(),
            'provider_fee' => (int) round($amount * 0.015), 'status' => PaymentStatus::Approved, 'paid_at' => $paidAt,
        ]);
        $payment->forceFill(['created_at' => $paidAt, 'updated_at' => $paidAt])->save();
        $payable->forceFill(['created_at' => $paidAt, 'updated_at' => $paidAt])->save();

        $split = $commission->split($amount, $commission->currentRate($partner));
        Payout::create([
            'payment_id' => $payment->id, 'partner_id' => $partner->id,
            'source_type' => $payable->getMorphClass(), 'source_id' => $payable->getKey(),
            'gross_amount' => $split['gross'], 'commission_rate' => $split['rate'], 'commission_amount' => $split['commission'],
            'net_amount' => $split['net'], 'payout_phone' => $partner->payout_phone, 'payout_method' => $partner->payout_method,
            'idempotency_key' => "demo-pay{$payment->id}", 'provider_payout_id' => $payoutStatus === PayoutStatus::Sent ? "demo_po_{$payment->id}" : null,
            'status' => $payoutStatus, 'attempts' => $payoutStatus === PayoutStatus::Failed ? 5 : 1,
            'last_error' => $payoutStatus === PayoutStatus::Failed ? 'Numéro Mobile Money du bénéficiaire injoignable' : null,
            'sent_at' => $payoutStatus === PayoutStatus::Sent ? $paidAt->addMinutes(2) : null,
        ])->forceFill(['created_at' => $paidAt])->save();
    }
}
