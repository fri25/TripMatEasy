<?php

namespace App\Console\Commands;

use App\Services\Payments\PayoutRelease;
use Illuminate\Console\Command;

/**
 * Arrivée automatique des clients (X heures après le jour d'arrivée, sans litige) et
 * libération des reversements programmés devenus dus. Planifiée toutes les 15 minutes.
 */
class ReleasePayouts extends Command
{
    protected $signature = 'payouts:release';

    protected $description = 'Confirme les arrivées automatiques et libère les reversements dus';

    public function handle(PayoutRelease $release): int
    {
        ['checked_in' => $checkedIn, 'released' => $released] = $release->runScheduled();
        $this->line("{$checkedIn} arrivée(s) confirmée(s) automatiquement, {$released} reversement(s) libéré(s).");

        return self::SUCCESS;
    }
}
