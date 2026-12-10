<?php

namespace App\Services\Auth;

use App\Models\OtpCode;
use App\Services\Notifications\NotificationService;
use Illuminate\Support\Facades\Hash;

/**
 * Connexion par numéro de téléphone et code à usage unique (CDC 4.1.1).
 */
class OtpService
{
    public function __construct(private readonly NotificationService $notifications) {}

    public function send(string $phone): void
    {
        $length = config('platform.otp.length');
        $code = str_pad((string) random_int(0, 10 ** $length - 1), $length, '0', STR_PAD_LEFT);

        OtpCode::where('phone', $phone)->whereNull('consumed_at')->update(['consumed_at' => now()]);
        OtpCode::create([
            'phone' => $phone,
            'code_hash' => Hash::make($code),
            'expires_at' => now()->addMinutes(config('platform.otp.ttl_minutes')),
        ]);

        $this->notifications->otp($phone, $code);
    }

    public function verify(string $phone, string $code): bool
    {
        $otp = OtpCode::where('phone', $phone)
            ->whereNull('consumed_at')
            ->where('expires_at', '>', now())
            ->latest('id')
            ->first();

        if (! $otp || $otp->attempts >= config('platform.otp.max_attempts')) {
            return false;
        }

        if (! Hash::check($code, $otp->code_hash)) {
            $otp->increment('attempts');

            return false;
        }

        $otp->update(['consumed_at' => now()]);

        return true;
    }
}
