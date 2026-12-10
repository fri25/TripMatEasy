<?php

namespace App\Listeners;

use App\Events\PaymentApproved;
use App\Models\Booking;
use App\Models\GroupBooking;
use App\Models\Order;
use App\Services\Documents\DocumentService;
use App\Services\Notifications\NotificationService;
use Illuminate\Contracts\Queue\ShouldQueue;

/**
 * Après un paiement : reçu PDF + confirmations à l'agent et au partenaire (CDC 5.6),
 * notification de chaque agent pour une mission de groupe (CDC 4.2.8).
 */
class SendPaymentConfirmations implements ShouldQueue
{
    public function __construct(
        private readonly NotificationService $notifications,
        private readonly DocumentService $documents,
    ) {}

    public function handle(PaymentApproved $event): void
    {
        $payment = $event->payment;
        $payable = $payment->payable;

        $document = $this->documents->receiptFor($payment);
        $this->notifications->paymentReceipt($payment, rtrim(config('platform.frontend_url'), '/')."/recus/{$document->number}");

        match (true) {
            $payable instanceof Booking => $this->notifications->bookingPaid($payable),
            $payable instanceof Order => $this->notifications->orderPaid($payable),
            $payable instanceof GroupBooking => $this->notifyGroup($payable),
            default => null,
        };
    }

    private function notifyGroup(GroupBooking $mission): void
    {
        $mission->loadMissing('structure', 'bookings.partner', 'orders');
        $mission->bookings->pluck('partner')->unique('id')
            ->each(fn ($partner) => $this->notifications->partnerNewGroup($mission, $partner));
        $mission->orders->each(fn (Order $o) => $this->notifications->orderPaid($o));
        foreach ($mission->members()->with('booking', 'groupBooking')->get() as $member) {
            $this->notifications->groupMemberAllocated($member);
            $member->update(['notified_at' => now()]);
        }
    }
}
