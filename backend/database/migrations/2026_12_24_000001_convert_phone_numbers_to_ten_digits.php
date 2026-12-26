<?php

use App\Support\Phone;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * Numéros béninois à 10 chiffres (depuis le 30 novembre 2024) : +229XXXXXXXX devient +22901XXXXXXXX.
 */
return new class extends Migration
{
    private const COLUMNS = [
        'structures' => ['phone'],
        'users' => ['phone'],
        'otp_codes' => ['phone'],
        'partners' => ['phone', 'whatsapp', 'payout_phone'],
        'bookings' => ['guest_phone'],
        'group_booking_members' => ['phone'],
        'payments' => ['payer_phone'],
        'payouts' => ['payout_phone'],
        'notification_logs' => ['to'],
    ];

    public function up(): void
    {
        foreach (self::COLUMNS as $table => $columns) {
            foreach ($columns as $column) {
                DB::table($table)->where($column, 'like', '+229%')->orderBy('id')
                    ->select('id', $column)->lazyById()
                    ->each(function ($row) use ($table, $column) {
                        $old = $row->{$column};
                        if (! preg_match('/^\+229\d{8}$/', $old)) {
                            return;
                        }
                        $new = Phone::normalize($old);
                        // users.phone est unique : si le nouveau numéro a déjà un compte, on ne fusionne pas
                        if ($table === 'users' && DB::table('users')->where('phone', $new)->exists()) {
                            Log::warning("Numéro {$old} non converti : {$new} a déjà un compte (utilisateur {$row->id}).");

                            return;
                        }
                        DB::table($table)->where('id', $row->id)->update([$column => $new]);
                    });
            }
        }
    }

    public function down(): void
    {
        foreach (self::COLUMNS as $table => $columns) {
            foreach ($columns as $column) {
                DB::table($table)->where($column, 'like', '+22901%')->orderBy('id')
                    ->select('id', $column)->lazyById()
                    ->each(function ($row) use ($table, $column) {
                        if (preg_match('/^\+22901(\d{8})$/', $row->{$column}, $m)) {
                            DB::table($table)->where('id', $row->id)->update([$column => '+229'.$m[1]]);
                        }
                    });
            }
        }
    }
};
