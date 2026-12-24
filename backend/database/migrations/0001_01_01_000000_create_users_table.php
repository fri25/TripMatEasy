<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Comptes et structures publiques.
 *
 * Les agents et gestionnaires se connectent par numéro de téléphone + OTP (CDC 4.1.1).
 * Partenaires et administrateurs peuvent aussi avoir un mot de passe (chiffré, CDC 6).
 */
return new class extends Migration
{
    public function up(): void
    {
        // Ministère, direction ou projet qui envoie des agents en mission (CDC 4.2.1)
        Schema::create('structures', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('type', 20); // App\Enums\StructureType
            $table->string('acronym', 30)->nullable();
            $table->string('ifu', 30)->nullable()->comment('Identifiant fiscal unique, pour la facture globale');
            $table->string('address')->nullable();
            $table->string('phone', 20)->nullable();
            $table->string('email')->nullable();
            $table->timestamps();
        });

        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('name')->nullable();
            $table->string('phone', 20)->unique()->comment('Format E.164, ex. +2290197000000');
            $table->string('email')->nullable()->unique();
            $table->string('role', 20)->default('agent')->index(); // App\Enums\UserRole
            $table->foreignId('structure_id')->nullable()->constrained()->nullOnDelete();
            $table->string('job_title')->nullable()->comment('Fonction de l\'agent');
            $table->timestamp('phone_verified_at')->nullable();
            $table->string('password')->nullable();
            $table->boolean('is_active')->default(true);
            $table->rememberToken();
            $table->timestamps();
        });

        Schema::create('otp_codes', function (Blueprint $table) {
            $table->id();
            $table->string('phone', 20)->index();
            $table->string('code_hash');
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->timestamp('expires_at');
            $table->timestamp('consumed_at')->nullable();
            $table->timestamps();
        });

        Schema::create('password_reset_tokens', function (Blueprint $table) {
            $table->string('email')->primary();
            $table->string('token');
            $table->timestamp('created_at')->nullable();
        });

        Schema::create('sessions', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->foreignId('user_id')->nullable()->index();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->longText('payload');
            $table->integer('last_activity')->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sessions');
        Schema::dropIfExists('password_reset_tokens');
        Schema::dropIfExists('otp_codes');
        Schema::dropIfExists('users');
        Schema::dropIfExists('structures');
    }
};
