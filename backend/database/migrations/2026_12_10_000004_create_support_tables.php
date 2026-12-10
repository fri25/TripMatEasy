<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Documents (reçus, devis, factures), avis, paramètres et journal des notifications.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Reçus PDF et documents administratifs (CDC 4.1.7 et 4.2.6)
        Schema::create('documents', function (Blueprint $table) {
            $table->id();
            $table->string('number')->unique(); // REC-2026-000123, DEV-..., FAC-...
            $table->string('type', 20); // App\Enums\DocumentType
            $table->morphs('documentable'); // Payment ou GroupBooking
            $table->foreignId('user_id')->nullable()->constrained();
            $table->foreignId('structure_id')->nullable()->constrained();
            $table->unsignedBigInteger('amount');
            $table->string('pdf_path')->nullable();
            $table->timestamp('issued_at');
            $table->timestamps();
        });

        // Avis réservés aux clients ayant payé (CDC 4.1.6) : un avis par séjour ou commande
        Schema::create('reviews', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained();
            $table->foreignId('partner_id')->constrained();
            $table->morphs('reviewable'); // Booking ou Order payé(e)
            $table->unsignedTinyInteger('rating');
            $table->text('comment')->nullable();
            $table->string('status', 20)->default('published')->index(); // App\Enums\ReviewStatus
            $table->foreignId('moderated_by')->nullable()->constrained('users');
            $table->timestamps();
            $table->unique(['reviewable_type', 'reviewable_id']);
        });

        // Paramètres modifiables depuis le back-office (taux de commission, etc.)
        Schema::create('settings', function (Blueprint $table) {
            $table->string('key')->primary();
            $table->text('value');
            $table->timestamps();
        });

        Schema::create('notification_logs', function (Blueprint $table) {
            $table->id();
            $table->string('channel', 20); // App\Enums\NotificationChannel
            $table->string('to', 20);
            $table->string('template');
            $table->nullableMorphs('notifiable');
            $table->text('body');
            $table->string('status', 20)->default('queued'); // queued | sent | failed
            $table->string('provider_message_id')->nullable();
            $table->text('error')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notification_logs');
        Schema::dropIfExists('settings');
        Schema::dropIfExists('reviews');
        Schema::dropIfExists('documents');
    }
};
