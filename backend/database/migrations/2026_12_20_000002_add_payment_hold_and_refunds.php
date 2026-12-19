<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Blocage de la chambre pendant le paiement et paiements à rembourser. Ajouts seuls.
 *
 * - bookings.expires_at : fin du blocage d'une réservation en attente de paiement.
 *   Les réservations déjà en attente gardent l'ancienne règle (création + 30 min).
 * - payments.refund_* : paiement reçu qui ne peut pas être honoré (paiement tardif sans
 *   chambre libre, double paiement…). L'admin rembourse puis renseigne refunded_at.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('bookings', function (Blueprint $table) {
            $table->timestamp('expires_at')->nullable()->after('status');
            $table->index(['room_type_id', 'status', 'expires_at']);
        });

        DB::table('bookings')->where('status', 'pending_payment')->whereNull('group_booking_id')
            ->orderBy('id')->each(function ($booking) {
                DB::table('bookings')->where('id', $booking->id)
                    ->update(['expires_at' => Carbon::parse($booking->created_at)->addMinutes(30)]);
            });

        Schema::table('payments', function (Blueprint $table) {
            $table->text('refund_reason')->nullable()->after('paid_at');
            $table->timestamp('refund_required_at')->nullable()->after('refund_reason')->index();
            $table->timestamp('refunded_at')->nullable()->after('refund_required_at');
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropIndex(['refund_required_at']);
            $table->dropColumn(['refund_reason', 'refund_required_at', 'refunded_at']);
        });
        Schema::table('bookings', function (Blueprint $table) {
            $table->dropIndex(['room_type_id', 'status', 'expires_at']);
            $table->dropColumn('expires_at');
        });
    }
};
