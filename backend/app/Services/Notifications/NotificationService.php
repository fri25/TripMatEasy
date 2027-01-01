<?php

namespace App\Services\Notifications;

use App\Enums\FulfillmentMode;
use App\Enums\NotificationChannel;
use App\Enums\OrderPaymentMode;
use App\Enums\OrderStatus;
use App\Http\Controllers\VendorScreenController;
use App\Jobs\DeliverMessage;
use App\Mail\AdminAlert;
use App\Models\Booking;
use App\Models\GroupBooking;
use App\Models\GroupBookingMember;
use App\Models\NotificationLog;
use App\Models\Order;
use App\Models\Partner;
use App\Models\Payment;
use App\Models\Payout;
use App\Services\Notifications\Channels\LogChannel;
use App\Services\Notifications\Channels\MailChannel;
use App\Services\Notifications\Channels\MessageChannel;
use App\Support\Phone;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Throwable;

/**
 * Point d'entrée unique des notifications (CDC 7) : WhatsApp d'abord, SMS en secours
 * pour les zones à réseau instable. Chaque envoi part en file (nouvelles tentatives)
 * et est journalisé dans notification_logs.
 *
 * Les messages aux partenaires portent un bouton WhatsApp (« Confirmer »…) et un lien
 * signé : le partenaire agit sans se connecter ni installer quoi que ce soit (CDC 6).
 */
class NotificationService
{
    public function __construct(
        private readonly MessageChannel $whatsapp,
        private readonly MessageChannel $sms,
    ) {}

    // --- Agents ----------------------------------------------------------------

    public function otp(string $phone, string $code, ?string $email = null): void
    {
        // SMS (ou e-mail) et envoi immédiat : l'agent attend le code à l'écran
        $this->send($phone, new Message('otp', "Votre code Tripizi : {$code}. Valable 10 minutes.", [$code], email: $email), preferSms: true, now: true);
    }

    public function bookingPaid(Booking $booking): void
    {
        $b = $booking->loadMissing('partner', 'roomType', 'user');
        if ($to = $b->guest_phone ?? $b->user?->phone) {
            $this->send($to, Message::make(
                'booking_paid',
                "Réservation {$b->reference} payée : {$b->partner->name}, {$b->roomType->name}, du {$b->check_in->format('d/m')} au {$b->check_out->format('d/m')}. L'hôtel va la confirmer.",
                $b,
                [$b->reference, $b->partner->name, $b->roomType->name, $b->check_in->format('d/m'), $b->check_out->format('d/m')],
            ));
        }
        if (! $b->group_booking_id) {
            $this->partnerNewBooking($b);
        }
    }

    public function bookingConfirmed(Booking $booking): void
    {
        $b = $booking->loadMissing('partner', 'user');
        if ($to = $b->guest_phone ?? $b->user?->phone) {
            $this->send($to, Message::make(
                'booking_confirmed',
                "{$b->partner->name} a confirmé votre réservation {$b->reference} (arrivée le {$b->check_in->format('d/m')}). Contact : {$b->partner->phone}.",
                $b,
                [$b->partner->name, $b->reference, $b->check_in->format('d/m'), $b->partner->phone],
            ));
        }
    }

    public function orderStatusChanged(Order $order): void
    {
        $order->loadMissing('user', 'partner');
        if ($order->fulfillment === FulfillmentMode::Pickup) {
            // À emporter : un seul message, quand c'est prêt (moins de messages à payer et à lire)
            if ($order->status === OrderStatus::Ready) {
                $this->orderReady($order);
            }

            return;
        }
        if ($order->user?->phone) {
            $this->send($order->user->phone, Message::make(
                'order_status',
                "Commande {$order->reference} ({$order->partner->name}) : {$order->status->label()}.",
                $order,
                [$order->reference, $order->partner->name, $order->status->label()],
            ));
        }
    }

    /** Commande à emporter prête : WhatsApp au client (SMS en secours), avec le lien de suivi. */
    public function orderReady(Order $order): void
    {
        $o = $order->loadMissing('user', 'partner');
        if (! $o->user?->phone) {
            return;
        }
        // Jamais vide : Meta refuse un paramètre de modèle vide
        $pay = $o->payment_mode === OrderPaymentMode::OnSite ? "À payer sur place : {$this->fcfa($o->total_amount)}." : 'Déjà payée.';
        $this->send($o->user->phone, Message::make(
            'order_ready',
            "Votre commande {$o->pickup_code} chez {$o->partner->name} est prête ! Allez la chercher et montrez ce numéro. {$pay}",
            $o,
            [(string) $o->pickup_code, $o->partner->name, $pay],
            link: rtrim(config('platform.frontend_url'), '/')."/commandes/{$o->id}",
        ));
    }

    public function groupMemberAllocated(GroupBookingMember $member): void
    {
        $member->loadMissing('booking.partner', 'booking.roomType', 'groupBooking');
        $b = $member->booking;
        if ($b) {
            $this->send($member->phone, Message::make(
                'group_member_allocated',
                "Mission « {$member->groupBooking->title} » : vous logez à {$b->partner->name} ({$b->roomType->name}) du {$b->check_in->format('d/m')} au {$b->check_out->format('d/m')}. Contact : {$b->partner->phone}.",
                $member,
                [$member->groupBooking->title, $b->partner->name, $b->roomType->name, $b->check_in->format('d/m'), $b->check_out->format('d/m'), $b->partner->phone],
            ));
        }
    }

    public function paymentReceipt(Payment $payment, string $url): void
    {
        if ($payment->payer_phone) {
            $this->send($payment->payer_phone, Message::make(
                'payment_receipt',
                "Paiement {$payment->reference} de {$this->fcfa($payment->amount)} reçu. Votre reçu pour le remboursement de mission :",
                $payment,
                [$payment->reference, $this->fcfa($payment->amount)],
                link: $url,
            ));
        }
    }

    // --- Partenaires : chaque nouvelle réservation / commande arrive sur WhatsApp ----

    /** Paiement reçu mais impossible à honorer (réservation expirée sans chambre libre, doublon). */
    public function paymentToRefund(Payment $payment): void
    {
        if ($payment->payer_phone) {
            $this->send($payment->payer_phone, Message::make(
                'payment_refund',
                "Tripizi : votre paiement de {$payment->amount} FCFA ({$payment->reference}) est bien reçu, "
                .'mais il n\'a pas pu être pris en compte (délai de paiement dépassé sans chambre libre, ou paiement en double). '
                .'Vous serez remboursé : notre équipe vous contacte.',
                $payment,
                params: [(string) $payment->amount, $payment->reference],
            ));
        }
    }

    public function partnerNewBooking(Booking $b): void
    {
        $b->loadMissing('partner', 'roomType');
        $this->send($this->partnerPhone($b->partner), Message::make(
            'partner_new_booking',
            "Nouvelle réservation {$b->reference} : {$b->guest_name}, {$b->roomType->name} × {$b->rooms}, {$b->nights} nuit(s) du {$b->check_in->format('d/m')} au {$b->check_out->format('d/m')}. Déjà payée : {$this->fcfa($b->total_amount)}. Touchez « Confirmer » ou répondez OK.",
            $b,
            [$b->reference, (string) $b->guest_name, "{$b->roomType->name} × {$b->rooms}", $b->check_in->format('d/m'), $b->check_out->format('d/m'), $this->fcfa($b->total_amount)],
            [["booking.confirm:{$b->id}", 'Confirmer']],
            $this->signed('partner.booking.confirm', ['booking' => $b->id]),
        ));
    }

    /** Mission de groupe : un seul message par hôtel, pour toutes ses chambres. */
    public function partnerNewGroup(GroupBooking $mission, Partner $partner): void
    {
        $bookings = $mission->bookings()->where('partner_id', $partner->id)->with('roomType')->get();
        if ($bookings->isEmpty()) {
            return;
        }
        $rooms = $bookings->groupBy('roomType.name')->map(fn ($g, $name) => count($g)." × {$name}")->implode(', ');
        $first = $bookings->first();
        $this->send($this->partnerPhone($partner), Message::make(
            'partner_new_group',
            "Mission de groupe {$mission->reference} ({$mission->structure->name}) : {$rooms}, du {$first->check_in->format('d/m')} au {$first->check_out->format('d/m')}. Déjà payée : {$this->fcfa((int) $bookings->sum('total_amount'))}. Touchez « Confirmer » ou répondez OK.",
            $mission,
            [$mission->reference, $mission->structure->name, $rooms, $first->check_in->format('d/m'), $first->check_out->format('d/m'), $this->fcfa((int) $bookings->sum('total_amount'))],
            [["group.confirm:{$mission->id}:{$partner->id}", 'Confirmer']],
            $this->signed('partner.group.confirm', ['mission' => $mission->id, 'partner' => $partner->id]),
        ));
    }

    public function orderPaid(Order $order): void
    {
        $o = $order->loadMissing('partner', 'items', 'deliveryBooking.partner');
        if ($o->fulfillment === FulfillmentMode::Pickup) {
            $this->vendorNewOrder($o);

            return;
        }
        $lines = $o->items->map(fn ($i) => "{$i->quantity}× {$i->name}")->implode(', ');
        $where = $o->fulfillment->value === 'delivery'
            ? 'à livrer'.($o->deliveryBooking ? " à {$o->deliveryBooking->partner->name}" : ($o->note ? " ({$o->note})" : ''))
            : 'à emporter';
        $this->send($this->partnerPhone($o->partner), Message::make(
            'partner_new_order',
            "Nouvelle commande {$o->reference}, {$where} : {$lines}. Déjà payée : {$this->fcfa($o->total_amount)}. Touchez « En préparation » ou répondez OK.",
            $o,
            [$o->reference, $where, $lines, $this->fcfa($o->total_amount)],
            [["order.advance:{$o->id}:preparing", 'En préparation']],
            $this->signed('partner.order.advance', ['order' => $o->id]),
        ));
    }

    /** Commande annulée par le client : le vendeur est prévenu s'il l'avait reçue. */
    public function orderCancelled(Order $order): void
    {
        $o = $order->loadMissing('partner');
        if ($o->payment_mode === OrderPaymentMode::OnSite || $o->payments()->where('status', 'approved')->exists()) {
            $this->send($this->partnerPhone($o->partner), Message::make(
                'partner_order_cancelled',
                'Commande '.($o->pickup_code ?? $o->reference)." ({$o->reference}) annulée par le client. Ne la préparez pas.",
                $o,
                [$o->pickup_code ?? $o->reference, $o->reference],
            ));
        }
    }

    /**
     * Nouvelle commande à emporter, au vendeur : numéro de retrait, plats, mode de paiement et
     * lien direct vers la commande sur l'écran vendeur (lien signé 24 h).
     */
    private function vendorNewOrder(Order $o): void
    {
        $lines = $o->items->map(fn ($i) => "{$i->quantity}× {$i->name}")->implode(', ');
        $payment = $o->payment_mode === OrderPaymentMode::OnSite
            ? "À ENCAISSER sur place : {$this->fcfa($o->total_amount)}"
            : 'Déjà payée en ligne : '.$this->fcfa((int) $o->subtotal + (int) $o->delivery_fee);
        $this->send($this->partnerPhone($o->partner), Message::make(
            'vendor_new_order',
            "Nouvelle commande {$o->pickup_code} : {$lines}. {$payment}. Touchez « En préparation » ou ouvrez vos commandes :",
            $o,
            [(string) $o->pickup_code, $lines, $payment],
            [["order.advance:{$o->id}:preparing", 'En préparation']],
            VendorScreenController::link($o->partner, $o),
        ));
    }

    public function payoutSent(Payout $payout): void
    {
        $this->send($payout->payout_phone, Message::make(
            'payout_sent',
            "Tripizi vous a versé {$this->fcfa($payout->net_amount)} (commission {$this->fcfa($payout->commission_amount)} retenue).",
            $payout,
            [$this->fcfa($payout->net_amount), $this->fcfa($payout->commission_amount)],
        ));
    }

    public function partnerReminder(Booking $b): void
    {
        $b->loadMissing('partner');
        $this->send($this->partnerPhone($b->partner), Message::make(
            'partner_reminder',
            "Rappel : la réservation {$b->reference} ({$b->guest_name}, arrivée le {$b->check_in->format('d/m')}) attend votre confirmation.",
            $b,
            [$b->reference, (string) $b->guest_name, $b->check_in->format('d/m')],
            [["booking.confirm:{$b->id}", 'Confirmer']],
            $this->signed('partner.booking.confirm', ['booking' => $b->id]),
        ));
    }

    /** Réponse libre dans la conversation WhatsApp (fenêtre de 24 h ouverte par le partenaire). */
    public function reply(string $to, string $text): void
    {
        $this->send($to, Message::make('reply', $text), now: true);
    }

    /**
     * Alerte l'administrateur : toujours journalisée, puis WhatsApp (SMS en secours) et e-mail
     * si configurés (ADMIN_ALERT_PHONE, ADMIN_ALERT_EMAIL).
     *
     * $throttleKey regroupe les alertes fréquentes (paiements échoués…) : une seule part par
     * fenêtre de $everySeconds ; les suivantes sont seulement journalisées (et visibles dans
     * le bloc « À traiter » du tableau de bord).
     */
    public function alertAdmin(string $message, ?string $throttleKey = null, int $everySeconds = 600): void
    {
        Log::critical("[ALERTE ADMIN] {$message}");

        if ($throttleKey) {
            $key = "admin-alert:{$throttleKey}";
            if (RateLimiter::tooManyAttempts($key, 1)) {
                return;
            }
            RateLimiter::hit($key, $everySeconds);
        }

        if ($phone = Phone::normalize(config('platform.admin_alert_phone'))) {
            $this->send($phone, Message::make('admin_alert', "[ALERTE] {$message}", params: [$message]));
        }
        if ($email = config('platform.admin_alert_email')) {
            try {
                Mail::to($email)->queue(new AdminAlert($message));
            } catch (Throwable $e) {
                Log::error('Alerte admin : e-mail non envoyé', ['error' => $e->getMessage()]);
            }
        }
    }

    // --- Envoi -----------------------------------------------------------------

    public function send(string $to, Message $message, bool $preferSms = false, bool $now = false): void
    {
        $now ? DeliverMessage::dispatchSync($to, $message, $preferSms) : DeliverMessage::dispatch($to, $message, $preferSms);
    }

    /** Envoi effectif, appelé par la tâche DeliverMessage. */
    public function deliver(string $to, Message $message, bool $preferSms = false): void
    {
        $order = $preferSms
            ? [[NotificationChannel::Sms, $this->sms], [NotificationChannel::WhatsApp, $this->whatsapp]]
            : [[NotificationChannel::WhatsApp, $this->whatsapp], [NotificationChannel::Sms, $this->sms]];
        // WhatsApp pas encore activé : il ne fait qu'écrire dans les journaux, l'e-mail part vraiment
        if ($this->sms instanceof MailChannel) {
            $order = $this->whatsapp instanceof LogChannel
                ? [[NotificationChannel::Email, $this->sms]]
                : array_map(fn ($o) => $o[1] === $this->sms ? [NotificationChannel::Email, $this->sms] : $o, $order);
        }
        $last = null;

        foreach ($order as [$channel, $driver]) {
            // Code de connexion : le canal de développement ne fait qu'écrire dans les logs. Il ne
            // « rattrape » pas un SMS raté, sinon l'écran annonce un code que personne ne reçoit.
            if ($preferSms && $last && $driver instanceof LogChannel) {
                break;
            }
            $log = NotificationLog::create([
                'channel' => $channel,
                'to' => $to,
                'template' => $message->template,
                'notifiable_type' => $message->notifiableType,
                'notifiable_id' => $message->notifiableId,
                'body' => $message->text(),
            ]);

            try {
                $log->update(['status' => 'sent', 'provider_message_id' => $driver->send($to, $message)]);

                return;
            } catch (Throwable $e) {
                $log->update(['status' => 'failed', 'error' => mb_substr($e->getMessage(), 0, 1000)]);
                $last = $e;
            }
        }

        if ($last instanceof UndeliverableException) {
            return; // noté dans notification_logs : réessayer ne donnerait pas d'adresse
        }

        throw $last; // aucun vrai canal n'a abouti : la file réessaiera
    }

    private function partnerPhone(Partner $partner): string
    {
        return $partner->whatsapp ?: $partner->phone;
    }

    /** Lien signé valable 7 jours : agit sans connexion, falsification impossible. */
    private function signed(string $route, array $params): string
    {
        return URL::temporarySignedRoute($route, now()->addDays(7), $params);
    }

    private function fcfa(int $amount): string
    {
        return number_format($amount, 0, ',', ' ').' FCFA';
    }
}
