<?php

namespace Database\Seeders;

use App\Enums\BookingStatus;
use App\Enums\FulfillmentMode;
use App\Enums\OrderPaymentMode;
use App\Enums\OrderStatus;
use App\Enums\PartnerStatus;
use App\Enums\PartnerType;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\PayoutStatus;
use App\Enums\ReviewStatus;
use App\Enums\UserRole;
use App\Models\Booking;
use App\Models\City;
use App\Models\Landmark;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\Partner;
use App\Models\Payout;
use App\Models\Review;
use App\Models\Setting;
use App\Models\User;
use App\Services\Orders\OrderService;
use App\Services\Payments\CommissionCalculator;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Démo Tripizi à Ouidah (Vodun Days) : vendeurs, menus, hôtels, clients, commandes, paiements
 * et avis TOUS FICTIFS, avec des photos libres de droits (Wikimedia Commons, crédits dans
 * database/seeders/demo/photos/credits.json et sur la page /credits-photos).
 *
 * Local seulement : refuse de tourner en production. Relançable : ne recrée pas ce qui existe.
 * Lancement : php artisan tripizi:demo
 */
class OuidahDemoSeeder extends Seeder
{
    private const PHOTOS = __DIR__.'/demo/photos';

    /** Préfixe des numéros fictifs (plage +229019001…, jamais attribuée à un vrai client). */
    private const PHONE = '+229019001';

    private const DONE = 'demo_ouidah_orders';

    public function run(CommissionCalculator $commission): void
    {
        if (app()->environment('production')) {
            throw new RuntimeException('Démo refusée en production : données fictives seulement en local.');
        }
        mt_srand(2027);

        $city = City::updateOrCreate(['slug' => 'ouidah'], ['name' => 'Ouidah', 'department' => 'Atlantique', 'is_active' => true]);
        $this->landmarks($city);

        $vendors = collect($this->vendors())->map(fn (array $v, int $i) => $this->vendor($city, $v, $i));
        collect($this->hotels())->each(fn (array $h, int $i) => $this->hotel($city, $h, $i));

        $clients = collect([
            ['Aïcha Dossou', '0101'], ['Koffi Mensah', '0102'], ['Léa Martin', '0103'], ['Rodrigue Agossou', '0104'], ['Sarah N\'Diaye', '0105'],
        ])->map(fn ($c) => User::firstOrCreate(['phone' => self::PHONE.$c[1]], ['name' => $c[0], 'role' => UserRole::Agent]));

        // Commandes et avis : une seule fois (relancer la démo ne les double pas). Le repère n'est
        // posé qu'à la fin : une installation interrompue se complète à la relance.
        if (! Setting::get(self::DONE)) {
            $active = $vendors->filter(fn (Partner $p) => $p->status === PartnerStatus::Active)->values();
            $this->history($active, $clients, $commission);
            $this->today($active, $clients, $commission);
            $this->reviews($active, $clients);
            $this->hotelStays($clients);
            Setting::put(self::DONE, now()->toDateString());
        }
    }

    private function landmarks(City $city): void
    {
        foreach ([
            ['Ouidah centre (place Chacha)', 6.3621, 2.0853],
            ['Temple des Pythons', 6.3637, 2.0866],
            ['Route des Esclaves', 6.3420, 2.0880],
            ['Plage (Porte du Non-Retour)', 6.3256, 2.0897],
        ] as $i => [$name, $lat, $lng]) {
            Landmark::firstOrCreate(['city_id' => $city->id, 'name' => $name], ['latitude' => $lat, 'longitude' => $lng, 'position' => $i + 1]);
        }
    }

    /** @return list<array<string, mixed>> */
    private function vendors(): array
    {
        return [
            ['Chez Maman Akassa', PartnerType::Stand, 'Marché Kpassè', 6.3650, 2.0841, 'etal-klakou', [
                ['Akassa sauce tomate et poisson', 1000, 'akassa-sauce'], ['Akassa en feuilles (×3)', 500, 'akassa-feuilles'], ['Poisson braisé au piment', 2000, 'poisson-piment'],
            ]],
            ['Maquis Le Python Gourmand', PartnerType::Maquis, 'Près du Temple des Pythons', 6.3641, 2.0872, 'resto-terrasse', [
                ['Pâte de maïs sauce gombo', 1500, 'pate-sauce'], ['Igname pilée sauce légumes', 2500, 'igname-legumes'], ['Riz au poisson', 2000, 'riz-poisson'], ['Jus de bissap', 500, null],
            ]],
            ['Aloko de Tantie Rose', PartnerType::Stand, 'Place Chacha', 6.3616, 2.0849, 'aloko', [
                ['Aloko (bananes plantain frites)', 500, 'aloko'], ['Aloko et poisson frit', 2000, 'aloko-poisson'], ['Ata (beignets de haricot)', 300, 'ata'],
            ]],
            ['Le Comptoir de la Basilique', PartnerType::Restaurant, 'Face à la basilique', 6.3629, 2.0861, 'poisson-riz-aloko', [
                ['Poisson grillé, riz et aloko', 3500, 'poisson-riz-aloko'], ['Salade composée', 2000, 'salade'], ['Watché complet', 1500, 'watche'], ['Eau minérale', 300, null],
            ]],
            ['Grillades du Fort portugais', PartnerType::Maquis, 'Musée d\'histoire', 6.3608, 2.0838, 'poisson-braise', [
                ['Poisson braisé', 2500, 'poisson-braise'], ['Poisson fumé', 1500, 'poisson-fume'], ['Aloko', 500, 'aloko'],
            ]],
            ['Beignets de Mère Kpodo', PartnerType::Stand, 'Rue du Marché', 6.3655, 2.0858, 'atchonmon', [
                ['Atchonmon (beignets)', 200, 'atchonmon'], ['Ata (beignets de haricot)', 300, 'ata'], ['Bouillie de mil', 300, null],
            ]],
            ['La Paillote de la Plage', PartnerType::Restaurant, 'Plage de Ouidah', 6.3262, 2.0905, 'hotel-plage', [
                ['Poisson braisé du jour', 3000, 'poisson-braise'], ['Riz au poisson', 2500, 'riz-poisson'], ['Salade de la plage', 2000, 'salade'],
            ]],
            ['Maquis de la Route des Esclaves', PartnerType::Maquis, 'Route des Esclaves', 6.3421, 2.0884, 'marche-2', [
                ['Pâte de maïs sauce légumes', 1500, 'pate-sauce'], ['Riz au poisson', 2000, 'riz-poisson'],
            ]],
            ['Saveurs du Marché Kpassè', PartnerType::Stand, 'Marché Kpassè', 6.3647, 2.0846, 'marche-kpahou', [
                ['Watché (riz-haricot)', 1000, 'watche'], ['Aloko', 500, 'aloko'], ['Poisson fumé', 1500, 'poisson-fume'],
            ]],
            ['Grillades de nuit Chez Fifi', PartnerType::Maquis, 'Carrefour Zobè', 6.3633, 2.0829, 'marche-1', [
                ['Poisson braisé au piment', 2500, 'poisson-piment'], ['Aloko et poisson frit', 2000, 'aloko-poisson'],
            ]],
            // Fermé en ce moment : visible seulement avec « ouvert maintenant » décoché
            ['Watché Express', PartnerType::Stand, 'Gare routière', 6.3612, 2.0820, 'watche', [
                ['Watché complet', 1200, 'watche'], ['Aloko', 500, 'aloko'],
            ], 'closed'],
            // Prospect repéré : jamais visible des clients
            ['Maquis repéré (prospect)', PartnerType::Maquis, 'Quartier Tové', 6.3660, 2.0890, 'marche-tanougou', [
                ['Riz sauce', 1500, null],
            ], 'prospect'],
        ];
    }

    /** @param  array<int, mixed>  $v */
    private function vendor(City $city, array $v, int $i): Partner
    {
        [$name, $type, $district, $lat, $lng, $cover, $menu] = $v;
        $state = $v[7] ?? 'open';
        $phone = self::PHONE.sprintf('1%03d', $i + 1);
        $owner = User::firstOrCreate(['phone' => $phone], ['name' => "Gérant·e {$name}", 'role' => UserRole::Partner]);

        $partner = Partner::firstOrNew(['slug' => Str::slug($name).'-ouidah']);
        if (! $partner->exists) {
            $partner->fill([
                'owner_id' => $owner->id, 'city_id' => $city->id, 'type' => $type, 'name' => $name, 'district' => $district,
                'description' => "Démo Tripizi : {$name}, à Ouidah. Données fictives.",
                'latitude' => $lat, 'longitude' => $lng, 'phone' => $phone, 'whatsapp' => $phone,
                'payout_phone' => $phone, 'payout_method' => $i % 2 ? PaymentMethod::MoovMoney : PaymentMethod::MtnMomo,
                'opening_hours' => ['mon-sun' => [['07:00', '23:00']]], 'is_open' => $state !== 'closed', 'commission_rate' => 0,
            ]);
            $partner->owner_id = $owner->id;
            $partner->status = $state === 'prospect' ? PartnerStatus::Prospect : PartnerStatus::Active;
            $partner->verified_at = $state === 'prospect' ? null : now();
            $partner->save();
            $partner->photos()->create(['path' => $this->photo($cover), 'alt' => $name, 'position' => 0]);

            $category = $partner->menuCategories()->create(['name' => 'Menu', 'position' => 1]);
            foreach ($menu as [$dish, $price, $photo]) {
                $item = $partner->menuItems()->create(['menu_category_id' => $category->id, 'name' => $dish, 'price' => $price, 'is_available' => true]);
                if ($photo) {
                    $item->photos()->create(['path' => $this->photo($photo), 'alt' => $dish, 'position' => 0]);
                }
            }
        }

        return $partner;
    }

    /** @return list<array<string, mixed>> */
    private function hotels(): array
    {
        return [
            ['Auberge du Python', 'Centre historique', 6.3639, 2.0877, ['chambre-1', 'chambre-2'], [['Chambre ventilée', 12000, 6], ['Chambre climatisée', 18000, 8]]],
            ['Les Cocotiers de Ouidah', 'Route de la plage', 6.3301, 2.0902, ['hotel-plage', 'chambre-1'], [['Bungalow jardin', 25000, 5], ['Suite vue mer', 40000, 2]]],
            ['Résidence Place Chacha', 'Place Chacha', 6.3624, 2.0846, ['chambre-2', 'chambre-1'], [['Studio climatisé', 20000, 4]]],
        ];
    }

    /** @param  array<int, mixed>  $h */
    private function hotel(City $city, array $h, int $i): void
    {
        [$name, $district, $lat, $lng, $photos, $rooms] = $h;
        $phone = self::PHONE.sprintf('2%03d', $i + 1);
        $owner = User::firstOrCreate(['phone' => $phone], ['name' => "Gérant·e {$name}", 'role' => UserRole::Partner]);

        $partner = Partner::firstOrNew(['slug' => Str::slug($name)]);
        if ($partner->exists) {
            return;
        }
        $partner->fill([
            'city_id' => $city->id, 'type' => PartnerType::Hotel, 'name' => $name, 'district' => $district,
            'description' => "Démo Tripizi : {$name}, à Ouidah. Données fictives.",
            'latitude' => $lat, 'longitude' => $lng, 'phone' => $phone, 'whatsapp' => $phone,
            'payout_phone' => $phone, 'payout_method' => PaymentMethod::MtnMomo,
        ]);
        $partner->owner_id = $owner->id;
        $partner->status = PartnerStatus::Active;
        $partner->verified_at = now();
        $partner->save();
        foreach ($photos as $p => $key) {
            $partner->photos()->create(['path' => $this->photo($key), 'alt' => $name, 'position' => $p]);
        }
        foreach ($rooms as [$room, $price, $quantity]) {
            $partner->roomTypes()->create(['name' => $room, 'capacity' => 2, 'quantity' => $quantity, 'price_per_night' => $price, 'is_active' => true]);
        }
    }

    /** Copie une photo de démo sur le disque public (une seule fois) et renvoie son chemin. */
    private function photo(string $key): string
    {
        $path = "demo/ouidah/{$key}.jpg";
        if (! Storage::disk('public')->exists($path)) {
            Storage::disk('public')->put($path, (string) file_get_contents(self::PHOTOS."/{$key}.jpg"));
        }

        return $path;
    }

    /** Commandes des 6 derniers jours, récupérées (tableau de bord du festival). */
    private function history($vendors, $clients, CommissionCalculator $commission): void
    {
        foreach (range(6, 1) as $daysAgo) {
            foreach (range(1, mt_rand(4, 9)) as $n) {
                $at = CarbonImmutable::now()->subDays($daysAgo)->setTime(mt_rand(10, 21), mt_rand(0, 59));
                $this->order($vendors->random(), $clients->random(), $at, OrderStatus::Delivered, mt_rand(0, 3) ? 'online' : 'on_site', $commission);
            }
        }
    }

    /** Commandes du jour à toutes les étapes, pour l'écran vendeur et le suivi client. */
    private function today($vendors, $clients, CommissionCalculator $commission): void
    {
        $now = CarbonImmutable::now();
        $steps = [
            [OrderStatus::Delivered, 'online', 150], [OrderStatus::Delivered, 'on_site', 120], [OrderStatus::Ready, 'online', 25],
            [OrderStatus::Ready, 'on_site', 15], [OrderStatus::Preparing, 'online', 12], [OrderStatus::Preparing, 'on_site', 9],
            [OrderStatus::Received, 'online', 4], [OrderStatus::PayOnSite, 'on_site', 2], [OrderStatus::Cancelled, 'online', 60],
        ];
        foreach ($vendors->take(4) as $vendor) {
            foreach ($steps as [$status, $mode, $minutesAgo]) {
                $this->order($vendor, $clients->random(), $now->subMinutes($minutesAgo + mt_rand(0, 5)), $status, $mode, $commission);
            }
        }
    }

    private function order(Partner $vendor, User $client, CarbonImmutable $at, OrderStatus $status, string $mode, CommissionCalculator $commission): void
    {
        $items = $vendor->menuItems()->get()->shuffle()->take(mt_rand(1, 2));
        $lines = $items->map(fn (MenuItem $i) => ['menu_item_id' => $i->id, 'name' => $i->name, 'unit_price' => $i->price, 'quantity' => $q = mt_rand(1, 2), 'total' => $i->price * $q]);
        $subtotal = (int) $lines->sum('total');
        $online = $mode === 'online';
        $fee = $online ? 150 : 0;

        $day = $at->setTimezone(config('platform.payouts.timezone'))->toDateString();
        $number = (int) Order::where('partner_id', $vendor->id)->whereDate('pickup_day', $day)->max('pickup_number') + 1;

        $order = Order::create([
            'user_id' => $client->id, 'partner_id' => $vendor->id, 'fulfillment' => FulfillmentMode::Pickup,
            'payment_mode' => $online ? OrderPaymentMode::Online : OrderPaymentMode::OnSite,
            'subtotal' => $subtotal, 'delivery_fee' => 0, 'service_fee' => $fee, 'total_amount' => $subtotal + $fee,
            'status' => $status, 'status_changed_at' => $at,
            'ready_at' => in_array($status, [OrderStatus::Ready, OrderStatus::Delivered], true) ? $at->addMinutes(12) : null,
            'picked_up_at' => $status === OrderStatus::Delivered ? $at->addMinutes(20) : null,
            'cancelled_at' => $status === OrderStatus::Cancelled ? $at->addMinutes(3) : null,
            'cancellation_reason' => $status === OrderStatus::Cancelled ? 'Annulée par le client' : null,
        ]);
        $order->forceFill([
            'pickup_day' => $day, 'pickup_number' => $number, 'pickup_code' => OrderService::formatPickupCode($number),
            'created_at' => $at, 'updated_at' => $at,
        ])->saveQuietly();
        $order->items()->createMany($lines->all());

        if (! $online || $status === OrderStatus::PayOnSite) {
            return;
        }
        $payment = $order->payments()->create([
            'payer_id' => $client->id, 'amount' => $order->total_amount, 'currency' => 'XOF',
            'method' => mt_rand(0, 2) ? PaymentMethod::MtnMomo : PaymentMethod::MoovMoney,
            'payer_phone' => $client->phone, 'provider' => 'fake', 'provider_transaction_id' => 'demo_tx_'.Str::uuid(),
            'provider_fee' => (int) round($order->total_amount * 0.015), 'status' => PaymentStatus::Approved, 'paid_at' => $at,
            'refund_reason' => $status === OrderStatus::Cancelled ? 'Commande annulée par le client avant préparation (démo).' : null,
            'refund_required_at' => $status === OrderStatus::Cancelled ? $at->addMinutes(3) : null,
        ]);
        $payment->forceFill(['created_at' => $at, 'updated_at' => $at])->saveQuietly();

        $split = $commission->split($subtotal, $commission->currentRate($vendor));
        $payoutStatus = match ($status) {
            OrderStatus::Delivered => PayoutStatus::Sent,
            OrderStatus::Cancelled => PayoutStatus::Cancelled,
            default => PayoutStatus::OnHold,
        };
        Payout::create([
            'payment_id' => $payment->id, 'partner_id' => $vendor->id, 'source_type' => $order->getMorphClass(), 'source_id' => $order->id,
            'gross_amount' => $split['gross'], 'commission_rate' => $split['rate'], 'commission_amount' => $split['commission'], 'net_amount' => $split['net'],
            'payout_phone' => $vendor->payout_phone, 'payout_method' => $vendor->payout_method, 'idempotency_key' => "demo-ouidah-order{$order->id}",
            'status' => $payoutStatus, 'release_on' => 'delivered', 'attempts' => $payoutStatus === PayoutStatus::Sent ? 1 : 0,
            'released_at' => $payoutStatus === PayoutStatus::Sent ? $at->addMinutes(20) : null,
            'sent_at' => $payoutStatus === PayoutStatus::Sent ? $at->addMinutes(22) : null,
            'provider_payout_id' => $payoutStatus === PayoutStatus::Sent ? "demo_ouidah_po_{$order->id}" : null,
        ]);
    }

    /** Séjours passés et avis pour les hôtels de démo (ils apparaissent ainsi en tête de liste). */
    private function hotelStays($clients): void
    {
        $comments = ['Chambre propre et calme, à deux pas du festival.', 'Personnel adorable, petit-déjeuner copieux.', 'Très bien situé, on a tout fait à pied.', 'Bon séjour, la climatisation était un peu bruyante.'];
        foreach ($this->hotels() as [$name]) {
            $hotel = Partner::where('slug', Str::slug($name))->first();
            $room = $hotel?->roomTypes()->first();
            if (! $room) {
                continue;
            }
            foreach ($clients->shuffle()->take(mt_rand(3, 5)) as $client) {
                $in = CarbonImmutable::now()->subDays(mt_rand(10, 40))->startOfDay();
                $booking = Booking::create([
                    'user_id' => $client->id, 'partner_id' => $hotel->id, 'room_type_id' => $room->id,
                    'check_in' => $in, 'check_out' => $in->addDays(2), 'nights' => 2, 'rooms' => 1,
                    'unit_price' => $room->price_per_night, 'total_amount' => $room->price_per_night * 2,
                    'guest_name' => $client->name, 'guest_phone' => $client->phone, 'status' => BookingStatus::Completed,
                ]);
                $rating = [5, 5, 4, 4, 3][mt_rand(0, 4)];
                Review::forceCreate([
                    'user_id' => $client->id, 'partner_id' => $hotel->id,
                    'reviewable_type' => $booking->getMorphClass(), 'reviewable_id' => $booking->id,
                    'rating' => $rating, 'comment' => $comments[array_rand($comments)],
                    'status' => ReviewStatus::Published, 'created_at' => $in->addDays(2),
                ]);
            }
            Review::refreshPartnerRating($hotel->id);
        }
    }

    private function reviews($vendors, $clients): void
    {
        $comments = [
            5 => ['Délicieux et prêt en 10 minutes, parfait entre deux cérémonies.', 'Le meilleur poisson braisé de Ouidah !', 'Accueil chaleureux, portions généreuses.'],
            4 => ['Très bon, un peu d\'attente à cause de la foule.', 'Bon rapport qualité-prix, je reviendrai.'],
            3 => ['Correct, mais le piment était trop fort pour moi.'],
        ];
        foreach ($vendors as $vendor) {
            Order::where('partner_id', $vendor->id)->where('status', OrderStatus::Delivered)->inRandomOrder()->take(mt_rand(2, 5))->get()
                ->each(function (Order $order) use ($comments) {
                    $rating = [5, 5, 5, 4, 4, 3][mt_rand(0, 5)];
                    Review::forceCreate([
                        'user_id' => $order->user_id, 'partner_id' => $order->partner_id,
                        'reviewable_type' => $order->getMorphClass(), 'reviewable_id' => $order->id,
                        'rating' => $rating, 'comment' => $comments[$rating][array_rand($comments[$rating])],
                        'status' => ReviewStatus::Published, 'created_at' => $order->created_at,
                    ]);
                });
            Review::refreshPartnerRating($vendor->id);
        }
    }
}
