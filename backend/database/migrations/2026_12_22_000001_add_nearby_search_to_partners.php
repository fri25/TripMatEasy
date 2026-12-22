<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Recherche « autour de moi » (Vodun Days) : interrupteur Ouvert / Fermé du vendeur et index
 * sur la position, pour que le filtre par rectangle autour du client reste rapide.
 * Ajouts seulement : aucune donnée existante n'est modifiée.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('partners', function (Blueprint $table) {
            $table->boolean('is_open')->default(true)->after('status')->comment('Interrupteur Ouvert / Fermé du vendeur');
            $table->index(['latitude', 'longitude'], 'partners_position_index');
        });
    }

    public function down(): void
    {
        Schema::table('partners', function (Blueprint $table) {
            $table->dropIndex('partners_position_index');
            $table->dropColumn('is_open');
        });
    }
};
