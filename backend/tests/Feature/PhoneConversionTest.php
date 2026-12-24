<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class PhoneConversionTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_with_an_old_number_reaches_the_converted_account(): void
    {
        User::create(['phone' => '+2290197000000', 'name' => 'Ancien numéro']);

        $this->postJson('/api/v1/auth/otp', ['phone' => '+229 97 00 00 00'])->assertSuccessful();

        $this->assertDatabaseHas('otp_codes', ['phone' => '+2290197000000']);
    }

    public function test_migration_converts_stored_numbers_without_breaking_unique_accounts(): void
    {
        $migration = require database_path('migrations/2026_12_24_000001_convert_phone_numbers_to_ten_digits.php');
        $migration->down();
        DB::table('users')->insert([
            ['phone' => '+22997000000', 'name' => 'Ancien', 'created_at' => now(), 'updated_at' => now()],
            ['phone' => '+2290196000000', 'name' => 'Nouveau', 'created_at' => now(), 'updated_at' => now()],
            ['phone' => '+22996000000', 'name' => 'Doublon', 'created_at' => now(), 'updated_at' => now()],
        ]);

        $migration->up();

        $this->assertSame(['+2290196000000', '+2290197000000', '+22996000000'], User::orderBy('phone')->pluck('phone')->all());
    }
}
