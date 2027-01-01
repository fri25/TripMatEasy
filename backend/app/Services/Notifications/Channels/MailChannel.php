<?php

namespace App\Services\Notifications\Channels;

use App\Mail\PlatformMessage;
use App\Models\Booking;
use App\Models\Order;
use App\Models\Partner;
use App\Models\Payment;
use App\Models\Payout;
use App\Services\Notifications\Message;
use App\Services\Notifications\UndeliverableException;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Support\Facades\Mail;

/**
 * Messages par e-mail (SMS_DRIVER=mail, réglages MAIL_*), à la place des SMS.
 * Un vendeur sans
 * adresse ne doit pas rater une commande : l'e-mail part alors à l'équipe, qui l'appelle.
 */
class MailChannel implements MessageChannel
{
    public function send(string $to, Message $message): ?string
    {
        $email = $message->email ?? $this->emailFor($to, $message);
        $forward = false;

        if (! $email && preg_match('/^(vendor|partner)_/', $message->template)) {
            $email = config('platform.admin_alert_email');
            $forward = true;
        }
        if (! $email) {
            throw new UndeliverableException("Aucune adresse e-mail connue pour {$to}");
        }

        Mail::to($email)->send(new PlatformMessage($message, $forward ? $to : null));

        return null;
    }

    /**
     * Jamais par le numéro seul, qu'un compte client ne prouve pas : par la commande ou
     * l'établissement concerné, dont le gérant est désigné par l'équipe.
     */
    private function emailFor(string $phone, Message $message): ?string
    {
        $class = $message->notifiableType ? Relation::getMorphedModel($message->notifiableType) : null;
        $about = $class ? $class::find($message->notifiableId) : null;

        if (preg_match('/^(vendor|partner|payout)_/', $message->template)) {
            $partner = match (true) {
                $about instanceof Partner => $about,
                $about instanceof Booking, $about instanceof Order, $about instanceof Payout => $about->partner,
                default => null, // mission de groupe : plusieurs hôtels, celui qui a ce numéro
            } ?? Partner::where('whatsapp', $phone)->orWhere('phone', $phone)->first();

            return $partner?->owner?->email;
        }

        return match (true) {
            $about instanceof Booking, $about instanceof Order => $about->user?->email,
            $about instanceof Payment => $about->payable?->user?->email,
            default => null,
        };
    }
}
