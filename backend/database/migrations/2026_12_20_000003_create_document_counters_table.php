<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Compteur de numérotation des reçus, devis et factures (REC-2027-000001…), une ligne par
 * type et par année, verrouillée pendant l'attribution d'un numéro.
 *
 * Remplace un « SELECT count(*) … FOR UPDATE » refusé par PostgreSQL : aucun reçu ne pouvait
 * être généré en production. Création de table seule ; le compteur repart du plus grand
 * numéro déjà attribué.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('document_counters', function (Blueprint $table) {
            $table->string('type', 20);
            $table->unsignedSmallInteger('year');
            $table->unsignedInteger('last_number')->default(0);
            $table->primary(['type', 'year']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('document_counters');
    }
};
