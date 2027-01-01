<?php

namespace App\Http\Controllers\Api;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\Auth\LoginEmail;
use App\Services\Auth\OtpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use App\Support\Phone;
use Throwable;

/**
 * Connexion par téléphone + OTP (agents, gestionnaires, partenaires).
 * Un premier passage crée le compte agent ; profil complété ensuite.
 */
class AuthController extends Controller
{
    private const PHONE_RULE = ['required', 'string', Phone::RULE];

    public function requestOtp(Request $request, OtpService $otp): JsonResponse
    {
        $data = $request->validate(['phone' => self::PHONE_RULE, ...$this->emailRule()]);
        $email = $this->email($data);
        try {
            $otp->send($data['phone'], $email);
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => 'Le code n\'a pas pu être envoyé. Réessayez dans un instant.'], 503);
        }

        return response()->json(['message' => $email ? 'Code envoyé par e-mail.' : 'Code envoyé par SMS.']);
    }

    /** Le formulaire de connexion demande l'e-mail quand les codes ne partent pas par SMS. */
    public function options(): JsonResponse
    {
        return response()->json(['email' => LoginEmail::enabled()]);
    }

    private function emailRule(): array
    {
        return LoginEmail::enabled() ? ['email' => ['required', 'email', 'max:190']] : [];
    }

    private function email(array $data): ?string
    {
        if (! LoginEmail::enabled()) {
            return null;
        }
        $email = mb_strtolower($data['email']);
        LoginEmail::check($data['phone'], $email);

        return $email;
    }

    public function verifyOtp(Request $request, OtpService $otp): JsonResponse
    {
        $data = $request->validate(['phone' => self::PHONE_RULE, 'code' => ['required', 'digits:6'], ...$this->emailRule()]);
        $email = $this->email($data);

        if (! $otp->verify($data['phone'], $data['code'], $email)) {
            throw ValidationException::withMessages(['code' => 'Code invalide ou expiré.']);
        }

        if ($email) {
            $user = LoginEmail::user($data['phone'], $email);
        } else {
            $user = User::firstOrCreate(['phone' => $data['phone']], ['role' => UserRole::Agent]);
            $user->forceFill(['phone_verified_at' => now()])->save();
        }
        abort_unless($user->is_active, 403, 'Compte désactivé.');

        return response()->json([
            'token' => $user->createToken('pwa')->plainTextToken,
            'user' => $user->load('structure'),
            'profile_complete' => filled($user->name),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json($request->user()->load('structure'));
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['nullable', 'email', 'unique:users,email,'.$request->user()->id],
            'job_title' => ['nullable', 'string', 'max:120'],
        ]);
        if (LoginEmail::enabled()) {
            unset($data['email']); // adresse de connexion : elle se change par l'équipe, pas sans preuve
        }
        $request->user()->update($data);

        return response()->json($request->user());
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Déconnecté.']);
    }
}
