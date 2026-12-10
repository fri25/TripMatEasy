<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Catalogue : villes, établissements partenaires (hôtels, restaurants, maquis),
 * chambres et disponibilités, menus. Montants en FCFA (XOF), entiers sans décimales.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cities', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('department')->default('Atacora');
            $table->boolean('is_active')->default(false)->comment('MVP : seule Tanguiéta est active');
            $table->timestamps();
        });

        Schema::create('partners', function (Blueprint $table) {
            $table->id();
            $table->foreignId('owner_id')->constrained('users');
            $table->foreignId('city_id')->constrained();
            $table->string('type', 20)->index(); // App\Enums\PartnerType
            $table->string('name');
            $table->string('slug')->unique();
            $table->text('description')->nullable();
            $table->string('district')->nullable()->comment('Quartier');
            $table->string('address')->nullable();
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->string('phone', 20);
            $table->string('whatsapp', 20)->nullable();
            // Compte de reversement des 90 % (CDC 5)
            $table->string('payout_phone', 20)->comment('Numéro Mobile Money de reversement');
            $table->string('payout_method', 20); // App\Enums\PaymentMethod (mtn_momo | moov_money)
            $table->json('opening_hours')->nullable()->comment('{"mon":[["07:00","22:00"]], ...}');
            $table->boolean('delivers_to_hotel')->default(false);
            $table->unsignedInteger('delivery_fee')->default(0);
            $table->decimal('commission_rate', 5, 2)->nullable()->comment('Surcharge du taux global (ex. 0 pour les premiers partenaires)');
            $table->string('status', 20)->default('pending')->index(); // App\Enums\PartnerStatus
            $table->timestamp('verified_at')->nullable()->comment('Vérification sur place');
            $table->foreignId('verified_by')->nullable()->constrained('users');
            $table->decimal('rating_avg', 3, 2)->default(0);
            $table->unsignedInteger('reviews_count')->default(0);
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('amenities', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique(); // air_conditioning, generator, wifi, parking
            $table->string('label');
            $table->string('icon')->nullable();
        });

        Schema::create('amenity_partner', function (Blueprint $table) {
            $table->foreignId('amenity_id')->constrained()->cascadeOnDelete();
            $table->foreignId('partner_id')->constrained()->cascadeOnDelete();
            $table->primary(['amenity_id', 'partner_id']);
        });

        // Photos des établissements, chambres et plats (images compressées, CDC 6)
        Schema::create('photos', function (Blueprint $table) {
            $table->id();
            $table->morphs('photoable');
            $table->string('path');
            $table->string('alt')->nullable();
            $table->unsignedSmallInteger('position')->default(0);
            $table->timestamps();
        });

        Schema::create('room_types', function (Blueprint $table) {
            $table->id();
            $table->foreignId('partner_id')->constrained()->cascadeOnDelete();
            $table->string('name'); // Chambre climatisée, Chambre ventilée
            $table->string('description')->nullable(); // Lit double · salle d'eau privée
            $table->unsignedTinyInteger('capacity')->default(1);
            $table->unsignedSmallInteger('quantity')->comment('Nombre de chambres de ce type');
            $table->unsignedInteger('price_per_night');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        // Calendrier des disponibilités : surcharge jour par jour (CDC 4.3.3)
        Schema::create('room_availabilities', function (Blueprint $table) {
            $table->id();
            $table->foreignId('room_type_id')->constrained()->cascadeOnDelete();
            $table->date('date');
            $table->unsignedSmallInteger('available')->comment('Chambres ouvertes à la vente ce jour');
            $table->unsignedInteger('price_override')->nullable();
            $table->unique(['room_type_id', 'date']);
        });

        Schema::create('menu_categories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('partner_id')->constrained()->cascadeOnDelete();
            $table->string('name'); // Plats, Boissons, Petit-déjeuner
            $table->unsignedSmallInteger('position')->default(0);
            $table->timestamps();
        });

        Schema::create('menu_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('partner_id')->constrained()->cascadeOnDelete();
            $table->foreignId('menu_category_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->string('description')->nullable();
            $table->unsignedInteger('price');
            $table->string('meal_plan', 20)->nullable()->comment('Utilisable en pension de groupe : breakfast|lunch|dinner');
            $table->boolean('is_available')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('menu_items');
        Schema::dropIfExists('menu_categories');
        Schema::dropIfExists('room_availabilities');
        Schema::dropIfExists('room_types');
        Schema::dropIfExists('photos');
        Schema::dropIfExists('amenity_partner');
        Schema::dropIfExists('amenities');
        Schema::dropIfExists('partners');
        Schema::dropIfExists('cities');
    }
};
