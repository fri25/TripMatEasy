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

// Libère les chambres des réservations non payées dans le délai (expires_at, 10 min par défaut).
// Le calcul des disponibilités ignore déjà une réservation expirée : cette tâche met l'état
// à jour. Un paiement qui arrive ensuite est accepté si la chambre est encore libre, sinon
// la réservation passe « à rembourser » (Booking::markAsPaid).
Schedule::call(function () {
    Booking::where('status', BookingStatus::PendingPayment)
        ->whereNull('group_booking_id')
        ->where('expires_at', '<', now())
        ->update(['status' => BookingStatus::Cancelled, 'cancelled_at' => now(), 'cancellation_reason' => Booking::EXPIRY_REASON]);
})->name('expire-unpaid-bookings')->everyMinute()->withoutOverlapping();

// Commandes de repas non payées : annulées après 30 min.
Schedule::call(function () {
    Order::where('status', OrderStatus::PendingPayment)
        ->whereNull('group_booking_id')
        ->where('created_at', '<', now()->subMinutes(30))
        ->update(['status' => OrderStatus::Cancelled, 'status_changed_at' => now()]);
})->name('expire-unpaid-orders')->everyFiveMinutes()->withoutOverlapping();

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

// Reversements programmés : arrivée automatique sans litige, puis libération (PayoutRelease).
Schedule::command('payouts:release')->name('release-payouts')->everyFifteenMinutes()->withoutOverlapping();
