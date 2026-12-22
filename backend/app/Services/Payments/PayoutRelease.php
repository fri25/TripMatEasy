<?php

namespace App\Services\Payments;

use App\Enums\BookingStatus;
use App\Enums\OrderStatus;
use App\Enums\PayoutStatus;
use App\Enums\PayoutTrigger;
use App\Jobs\ProcessPayout;
use App\Models\Booking;
use App\Models\Order;
use App\Models\Payout;
use App\Models\Setting;
use App\Support\Settings;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

/**
 * Quand reverser la part du partenaire (90 %).
 *
 * À la confirmation du paiement, chaque reversement reçoit un déclencheur (release_on) :
 *   - chambre : immediate, checkin (arrivée) ou checkout (départ), selon le réglage payout_trigger ;
 *   - repas : delivered (commande livrée ou servie), sauf si payout_trigger = immediate.
 * Tant que le déclencheur n'est pas atteint, le reversement est « programmé » (on_hold).
 *
 * Il part (status pending + ProcessPayout, avec ses nouvelles tentatives) quand :
 *   - le partenaire confirme l'arrivée, ou X heures après le jour d'arrivée sans litige ;
 *   - X heures après le jour de départ (checkout), arrivée enregistrée et sans litige ;
 *   - la commande passe « récupérée » (ou « livrée »), ou X heures après « prête » si le
 *     vendeur n'a pas touché « Récupérée » (réglage payout_after_ready_hours).
 * Une réservation annulée, remboursée ou à rembourser annule ses reversements programmés.
 */
class PayoutRelease
{
    public static function trigger(): PayoutTrigger
    {
        return PayoutTrigger::tryFrom((string) Setting::get('payout_trigger', config('platform.payouts.trigger')))
            ?? PayoutTrigger::AfterCheckin;
    }

    public static function delayHours(): int
    {
        return (int) Setting::get('payout_delay_hours', config('platform.payouts.delay_hours'));
    }

    /** Déclencheur d'un nouveau reversement, selon ce qui est payé. */
    public function releaseOnFor(Model $source): string
    {
        $trigger = self::trigger();
        if ($trigger === PayoutTrigger::Immediate) {
            return 'immediate';
        }

        return match (true) {
            $source instanceof Booking => $trigger === PayoutTrigger::AfterCheckout ? 'checkout' : 'checkin',
            $source instanceof Order => 'delivered',
            default => 'immediate',
        };
    }

    /** Statut initial d'un reversement : en file tout de suite, ou programmé. */
    public function initialStatus(string $releaseOn): PayoutStatus
    {
        return $releaseOn === 'immediate' ? PayoutStatus::Pending : PayoutStatus::OnHold;
    }

    /**
     * Libère les reversements programmés de cette réservation ou commande si leur déclencheur
     * est atteint. Idempotent.
     *
     * @return int nombre de reversements libérés
     */
    public function releaseIfDue(Model $source): int
    {
        $source->refresh();
        $payouts = Payout::where('source_type', $source->getMorphClass())->where('source_id', $source->getKey())
            ->where('status', PayoutStatus::OnHold)->get();

        $due = $payouts->filter(fn (Payout $p) => $this->isDue($p, $source));
        if ($due->isEmpty()) {
            return 0;
        }

        $released = DB::transaction(function () use ($due) {
            $ids = [];
            foreach ($due as $payout) {
                $locked = Payout::lockForUpdate()->find($payout->id);
                if ($locked?->status === PayoutStatus::OnHold) {
                    $locked->update(['status' => PayoutStatus::Pending, 'released_at' => now()]);
                    $ids[] = $locked->id;
                }
            }

            return $ids;
        });

        foreach ($released as $id) {
            ProcessPayout::dispatch($id)->afterCommit();
        }

        return count($released);
    }

    /** Annule les reversements encore programmés (réservation annulée avant le déclenchement). */
    public function cancelFor(Model $source, string $reason): int
    {
        return Payout::where('source_type', $source->getMorphClass())->where('source_id', $source->getKey())
            ->where('status', PayoutStatus::OnHold)
            ->update(['status' => PayoutStatus::Cancelled, 'cancel_reason' => mb_substr($reason, 0, 255), 'updated_at' => now()]);
    }

    /**
     * Tâche planifiée : arrivée automatique X heures après le jour d'arrivée (sans litige),
     * puis libération des reversements dus (arrivée ou départ).
     *
     * @return array{checked_in: int, released: int}
     */
    public function runScheduled(): array
    {
        $delay = self::delayHours();
        [$checkedIn, $released] = [0, 0];

        Booking::whereIn('status', [BookingStatus::Paid, BookingStatus::Confirmed])
            ->whereNull('checked_in_at')->whereNull('disputed_at')
            ->whereDate('check_in', '<=', now(config('platform.payouts.timezone'))->toDateString())
            ->each(function (Booking $booking) use ($delay, &$checkedIn) {
                if (now()->greaterThanOrEqualTo($this->dayStart($booking->check_in)->addHours($delay))) {
                    $booking->update(['checked_in_at' => now(), 'checked_in_by' => 'auto']);
                    $checkedIn++;
                }
            });

        Payout::where('status', PayoutStatus::OnHold)->whereIn('release_on', ['checkin', 'checkout'])
            ->where('source_type', (new Booking)->getMorphClass())
            ->distinct()->pluck('source_id')
            ->each(function ($bookingId) use (&$released) {
                if ($booking = Booking::find($bookingId)) {
                    $released += $this->releaseIfDue($booking);
                }
            });

        // Commandes prêtes depuis X heures sans « Récupérée » : la part du vendeur part quand même
        Payout::where('status', PayoutStatus::OnHold)->where('release_on', 'delivered')
            ->where('source_type', (new Order)->getMorphClass())
            ->distinct()->pluck('source_id')
            ->each(function ($orderId) use (&$released) {
                if ($order = Order::find($orderId)) {
                    $released += $this->releaseIfDue($order);
                }
            });

        return ['checked_in' => $checkedIn, 'released' => $released];
    }

    private function isDue(Payout $payout, Model $source): bool
    {
        if ($source instanceof Booking) {
            if (! in_array($source->status, [BookingStatus::Paid, BookingStatus::Confirmed, BookingStatus::Completed], true)
                || $source->disputed_at !== null) {
                return false;
            }

            return match ($payout->release_on) {
                'checkin' => $source->checked_in_at !== null,
                'checkout' => $source->checked_in_at !== null
                    && now()->greaterThanOrEqualTo($this->dayStart($source->check_out)->addHours(self::delayHours())),
                default => true,
            };
        }

        if ($source instanceof Order) {
            if (in_array($source->status, [OrderStatus::Cancelled, OrderStatus::Refunded, OrderStatus::PendingPayment], true)) {
                return false; // jamais de reversement sur une commande annulée
            }
            if ($payout->release_on !== 'delivered') {
                return true;
            }

            return $source->status === OrderStatus::Delivered
                || ($source->status === OrderStatus::Ready && $source->ready_at !== null
                    && now()->greaterThanOrEqualTo($source->ready_at->copy()->addHours(Settings::payoutAfterReadyHours())));
        }

        return true;
    }

    /** Début (minuit, heure du Bénin) d'une date de séjour. */
    private function dayStart($date): CarbonImmutable
    {
        return CarbonImmutable::parse($date->toDateString(), config('platform.payouts.timezone'));
    }
}
