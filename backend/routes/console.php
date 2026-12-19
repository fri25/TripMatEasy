<?php

use App\Enums\BookingStatus;
use App\Enums\OrderStatus;
use App\Models\Booking;
use App\Models\Order;
use App\Services\Notifications\NotificationService;
use Illuminate\Support\Facades\Schedule;

/*
| Tâches planifiées (conteneur « scheduler » : php artisan schedule:work).
*/

// Libère les chambres des réservations jamais payées (le paiement Mobile Money expire).
Schedule::call(function () {
    Booking::where('status', BookingStatus::PendingPayment)
        ->whereNull('group_booking_id')
        ->where('created_at', '<', now()->subMinutes(30))
        ->update(['status' => BookingStatus::Cancelled, 'cancelled_at' => now(), 'cancellation_reason' => 'Paiement non reçu']);

    Order::where('status', OrderStatus::PendingPayment)
        ->whereNull('group_booking_id')
        ->where('created_at', '<', now()->subMinutes(30))
        ->update(['status' => OrderStatus::Cancelled, 'status_changed_at' => now()]);
})->name('expire-unpaid')->everyFiveMinutes()->withoutOverlapping();

// Partenaire qui ne confirme pas : relance automatique puis alerte admin (CDC 10).
// L'annulation + remboursement automatiques attendent les règles d'annulation (CDC 5).
Schedule::call(function (NotificationService $notifications) {
    $reminder = config('platform.bookings.partner_reminder_minutes');
    $deadline = config('platform.bookings.partner_confirmation_minutes');

    Booking::with('partner')
        ->where('status', BookingStatus::Paid)
        ->whereBetween('updated_at', [now()->subMinutes($reminder + 5), now()->subMinutes($reminder)])
        ->each(fn (Booking $b) => $notifications->partnerReminder($b));

    Booking::where('status', BookingStatus::Paid)
        ->whereBetween('updated_at', [now()->subMinutes($deadline + 5), now()->subMinutes($deadline)])
        ->each(fn (Booking $b) => $notifications->alertAdmin("Réservation {$b->reference} non confirmée par le partenaire après {$deadline} min."));
})->name('partner-confirmation-reminders')->everyFiveMinutes()->withoutOverlapping();

// Paiements dont le webhook n'est jamais arrivé : relus chez l'agrégateur (filet de sécurité).
Schedule::command('payments:reconcile')->name('reconcile-payments')->everyFiveMinutes()->withoutOverlapping();
