<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Commande à emporter (Vodun Days) : numéro de retrait court (A-042) unique par vendeur et par
 * jour, paiement en ligne ou sur place, frais de service, expiration et dates de suivi.
 * Ajouts seulement : les commandes existantes gardent leurs valeurs (paiement en ligne).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->string('payment_mode', 20)->default('online')->after('fulfillment')->comment('online | on_site');
            $table->date('pickup_day')->nullable()->after('payment_mode')->comment('Jour du retrait (heure du Bénin)');
            $table->unsignedSmallInteger('pickup_number')->nullable()->after('pickup_day');
            $table->string('pickup_code', 10)->nullable()->after('pickup_number')->comment('Numéro de retrait, ex. A-042');
            $table->unsignedInteger('service_fee')->default(0)->after('delivery_fee')->comment('Frais de service (paiement en ligne), gardés par la plateforme');
            $table->timestamp('expires_at')->nullable()->after('status_changed_at')->comment('Paiement en ligne attendu avant');
            $table->timestamp('ready_at')->nullable()->after('expires_at');
            $table->timestamp('picked_up_at')->nullable()->after('ready_at');
            $table->timestamp('cancelled_at')->nullable()->after('picked_up_at');
            $table->string('cancellation_reason')->nullable()->after('cancelled_at');

            $table->unique(['partner_id', 'pickup_day', 'pickup_number'], 'orders_pickup_number_unique');
            $table->index(['status', 'expires_at']);
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropUnique('orders_pickup_number_unique');
            $table->dropIndex(['status', 'expires_at']);
            $table->dropColumn(['payment_mode', 'pickup_day', 'pickup_number', 'pickup_code', 'service_fee', 'expires_at', 'ready_at', 'picked_up_at', 'cancelled_at', 'cancellation_reason']);
        });
    }
};
