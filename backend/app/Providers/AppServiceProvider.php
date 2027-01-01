<?php

namespace App\Providers;

use App\Models\Booking;
use App\Models\GroupBooking;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\Partner;
use App\Models\Payment;
use App\Models\RoomType;
use App\Services\Notifications\Channels\BrevoSmsChannel;
use App\Services\Notifications\Channels\HttpSmsChannel;
use App\Services\Notifications\Channels\LogChannel;
use App\Services\Notifications\Channels\MailChannel;
use App\Services\Notifications\Channels\WhatsAppCloudChannel;
use App\Services\Notifications\NotificationService;
use App\Services\Payments\Contracts\PaymentGateway;
use App\Services\Payments\Gateways\FakeGateway;
use App\Services\Payments\Gateways\FedaPayGateway;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(PaymentGateway::class, fn () => match (config('services.payment_gateway', env('PAYMENT_GATEWAY', 'fake'))) {
            'fedapay' => new FedaPayGateway(config('services.fedapay')),
            default => new FakeGateway,
        });

        $this->app->singleton(NotificationService::class, fn () => new NotificationService(
            whatsapp: config('services.whatsapp.driver') === 'meta'
                ? new WhatsAppCloudChannel(config('services.whatsapp'))
                : new LogChannel('WhatsApp'),
            sms: match (config('services.sms.driver')) {
                'brevo' => new BrevoSmsChannel(config('services.sms')),
                'mail' => new MailChannel,
                'http' => new HttpSmsChannel(config('services.sms')),
                default => new LogChannel('SMS'),
            },
        ));
    }

    public function boot(): void
    {
        Model::shouldBeStrict(! $this->app->isProduction());

        // Noms courts et stables dans les colonnes polymorphes (*_type)
        Relation::enforceMorphMap([
            'booking' => Booking::class,
            'order' => Order::class,
            'group_booking' => GroupBooking::class,
            'payment' => Payment::class,
            'partner' => Partner::class,
            'room_type' => RoomType::class,
            'menu_item' => MenuItem::class,
            'payout' => \App\Models\Payout::class,
            'user' => \App\Models\User::class,
            'structure' => \App\Models\Structure::class,
            'group_booking_member' => \App\Models\GroupBookingMember::class,
        ]);

        // Limites serrées par numéro, larges par adresse IP : au Bénin, beaucoup de téléphones partagent
        // la même (réseau mobile, Wi-Fi d'une salle), et 20 personnes ne doivent pas bloquer la 21e.
        RateLimiter::for('otp', fn (Request $request) => [
            Limit::perMinute(3)->by('minute:'.$request->string('phone')),
            Limit::perHour(10)->by('heure:'.$request->string('phone')),
            Limit::perHour(150)->by('ip:'.$request->ip()),
            // Une même boîte mail ne peut pas être inondée en changeant de numéro
            ...($request->filled('email') ? [Limit::perHour(10)->by('mail:'.mb_strtolower($request->string('email')))] : []),
        ]);
        RateLimiter::for('otp-verify', fn (Request $request) => [
            Limit::perMinute(10)->by('numero:'.$request->string('phone')),
            Limit::perMinute(60)->by('ip:'.$request->ip()),
        ]);
    }
}
