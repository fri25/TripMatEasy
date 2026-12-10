<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Paiements entrants (agrégateur), répartition 10 % / 90 % et reversements aux partenaires.
 * Aucune donnée bancaire n'est stockée (CDC 6) : seulement les numéros Mobile Money et
 * les identifiants de transaction de l'agrégateur.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();
            $table->morphs('payable'); // Booking, Order ou GroupBooking
            $table->foreignId('payer_id')->nullable()->constrained('users');
            $table->unsignedBigInteger('amount');
            $table->string('currency', 3)->default('XOF');
            $table->string('method', 20); // App\Enums\PaymentMethod
            $table->string('payer_phone', 20)->nullable();
            $table->string('provider', 20)->default('fedapay');
            $table->string('provider_transaction_id')->nullable()->unique();
            $table->unsignedInteger('provider_fee')->default(0)->comment('Frais agrégateur, déduits de la marge plateforme');
            $table->string('status', 20)->default('pending')->index(); // App\Enums\PaymentStatus
            $table->timestamp('paid_at')->nullable();
            $table->json('provider_payload')->nullable();
            $table->timestamps();
        });

        // Une ligne par partenaire concerné : 1 pour un agent, N pour un groupe (CDC 5)
        Schema::create('payouts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payment_id')->constrained();
            $table->foreignId('partner_id')->constrained();
            $table->nullableMorphs('source'); // Booking ou Order à l'origine de la part
            $table->unsignedBigInteger('gross_amount');
            $table->decimal('commission_rate', 5, 2);
            $table->unsignedBigInteger('commission_amount');
            $table->unsignedBigInteger('net_amount')->comment('Montant reversé au partenaire');
            $table->string('payout_phone', 20);
            $table->string('payout_method', 20);
            // Idempotence : une part n'est jamais reversée deux fois (CDC 6)
            $table->string('idempotency_key')->unique();
            $table->string('provider_payout_id')->nullable()->unique();
            $table->string('status', 20)->default('pending')->index(); // App\Enums\PayoutStatus
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->text('last_error')->nullable();
            $table->timestamp('sent_at')->nullable();
            $table->timestamps();
        });

        // Journal des webhooks reçus, pour l'idempotence et l'audit
        Schema::create('webhook_events', function (Blueprint $table) {
            $table->id();
            $table->string('provider', 20);
            $table->string('event_id');
            $table->string('type');
            $table->json('payload');
            $table->boolean('signature_valid');
            $table->timestamp('processed_at')->nullable();
            $table->text('error')->nullable();
            $table->timestamps();
            $table->unique(['provider', 'event_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('webhook_events');
        Schema::dropIfExists('payouts');
        Schema::dropIfExists('payments');
    }
};
