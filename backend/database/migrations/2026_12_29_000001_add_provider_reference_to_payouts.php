<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Référence du transfert chez l'agrégateur, quand elle diffère de la clé d'idempotence : après un
 * transfert refusé, le suivant doit porter une référence neuve. Colonne vide pour l'existant.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payouts', function (Blueprint $table) {
            $table->string('provider_reference')->nullable()->after('provider_payout_id');
        });
    }

    public function down(): void
    {
        Schema::table('payouts', function (Blueprint $table) {
            $table->dropColumn('provider_reference');
        });
    }
};
