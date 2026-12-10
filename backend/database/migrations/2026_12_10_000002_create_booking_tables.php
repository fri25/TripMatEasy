<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Missions de groupe (structures), réservations d'hôtel et commandes de repas.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Demande de groupe d'une structure (CDC 4.2)
        Schema::create('group_bookings', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();
            $table->foreignId('structure_id')->constrained();
            $table->foreignId('manager_id')->constrained('users');
            $table->foreignId('city_id')->constrained();
            $table->string('title')->comment('Intitulé de la mission');
            $table->date('start_date');
            $table->date('end_date');
            $table->unsignedSmallInteger('agents_count');
            $table->unsignedSmallInteger('rooms_count');
            $table->json('meal_plans')->nullable()->comment('["breakfast","lunch","dinner"]');
            $table->unsignedBigInteger('total_amount')->default(0);
            $table->string('status', 20)->default('draft')->index(); // App\Enums\GroupBookingStatus
            $table->timestamp('allocated_at')->nullable();
            $table->timestamps();
        });

        Schema::create('bookings', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();
            $table->foreignId('user_id')->nullable()->constrained()->comment('Agent qui réserve (null si réservation de groupe)');
            $table->foreignId('group_booking_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('partner_id')->constrained();
            $table->foreignId('room_type_id')->constrained();
            $table->date('check_in');
            $table->date('check_out');
            $table->unsignedSmallInteger('nights');
            $table->unsignedSmallInteger('rooms')->default(1);
            $table->unsignedInteger('unit_price');
            $table->unsignedBigInteger('total_amount');
            $table->string('guest_name')->nullable();
            $table->string('guest_phone', 20)->nullable();
            $table->string('status', 20)->default('pending_payment')->index(); // App\Enums\BookingStatus
            $table->timestamp('confirmed_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->string('cancellation_reason')->nullable();
            $table->timestamps();
            $table->index(['partner_id', 'check_in', 'check_out']);
        });

        // Liste nominative des bénéficiaires d'une mission
        Schema::create('group_booking_members', function (Blueprint $table) {
            $table->id();
            $table->foreignId('group_booking_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->string('phone', 20);
            $table->string('job_title')->nullable();
            $table->foreignId('booking_id')->nullable()->constrained()->nullOnDelete()->comment('Hôtel et chambre attribués');
            $table->timestamp('notified_at')->nullable();
            $table->timestamps();
        });

        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();
            $table->foreignId('user_id')->nullable()->constrained();
            $table->foreignId('group_booking_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('partner_id')->constrained();
            $table->string('fulfillment', 20); // App\Enums\FulfillmentMode
            $table->foreignId('delivery_booking_id')->nullable()->constrained('bookings')->comment('Livraison à l\'hôtel de cette réservation');
            $table->string('delivery_address')->nullable();
            $table->timestamp('scheduled_for')->nullable();
            $table->unsignedBigInteger('subtotal');
            $table->unsignedInteger('delivery_fee')->default(0);
            $table->unsignedBigInteger('total_amount');
            $table->string('note')->nullable();
            $table->string('status', 20)->default('pending_payment')->index(); // App\Enums\OrderStatus
            $table->timestamp('status_changed_at')->nullable();
            $table->timestamps();
        });

        Schema::create('order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('menu_item_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name')->comment('Copie figée au moment de la commande');
            $table->unsignedInteger('unit_price');
            $table->unsignedSmallInteger('quantity');
            $table->unsignedBigInteger('total');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_items');
        Schema::dropIfExists('orders');
        Schema::dropIfExists('group_booking_members');
        Schema::dropIfExists('bookings');
        Schema::dropIfExists('group_bookings');
    }
};
