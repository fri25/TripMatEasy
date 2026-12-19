<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Reversement au partenaire après l'arrivée du client (ou le départ, ou la livraison du repas).
 * Ajouts seuls. Les reversements déjà créés (release_on vide) gardent leur fonctionnement.
 *
 * - payouts.release_on : déclencheur attendu (immediate, checkin, checkout, delivered) ;
 *   tant qu'il n'est pas atteint, le reversement est « programmé » (status on_hold).
 * - bookings.checked_in_* : arrivée confirmée par le partenaire, ou automatiquement.
 * - bookings.dispute_* : litige ouvert par l'admin, qui bloque le reversement.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payouts', function (Blueprint $table) {
            $table->string('release_on', 20)->nullable()->after('status');
            $table->timestamp('released_at')->nullable()->after('release_on');
            $table->string('cancel_reason')->nullable()->after('released_at');
        });

        Schema::table('bookings', function (Blueprint $table) {
            $table->timestamp('checked_in_at')->nullable()->after('confirmed_at');
            $table->string('checked_in_by', 20)->nullable()->after('checked_in_at'); // partner | auto | admin
            $table->timestamp('disputed_at')->nullable()->after('checked_in_by');
            $table->text('dispute_reason')->nullable()->after('disputed_at');
            $table->text('dispute_resolution')->nullable()->after('dispute_reason');
        });
    }

    public function down(): void
    {
        Schema::table('bookings', function (Blueprint $table) {
            $table->dropColumn(['checked_in_at', 'checked_in_by', 'disputed_at', 'dispute_reason', 'dispute_resolution']);
        });
        Schema::table('payouts', function (Blueprint $table) {
            $table->dropColumn(['release_on', 'released_at', 'cancel_reason']);
        });
    }
};
