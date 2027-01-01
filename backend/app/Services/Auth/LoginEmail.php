<?php

namespace App\Services\Auth;

use App\Enums\UserRole;
use App\Models\User;
use App\Support\Phone;
use Illuminate\Validation\ValidationException;

/**
 * Codes de connexion par e-mail (SMS_DRIVER=mail). Le code prouve l'adresse, pas le numéro : chaque
 * numéro est donc lié à une seule adresse, sinon n'importe qui ouvrirait le compte d'un autre.
 *
 * - nouveau client : sa première adresse devient celle de son compte ;
 * - vendeur : adresse saisie par l'équipe (admin → Partenaires, ou Terrain) ;
 * - administrateur : ADMIN_PHONE et ADMIN_EMAIL.
 */
class LoginEmail
{
    public static function enabled(): bool
    {
        return config('services.sms.driver') === 'mail';
    }

    public static function isAdmin(string $phone, string $email): bool
    {
        $admin = config('platform.admin');

        return filled($admin['email']) && Phone::normalize($admin['phone']) === $phone && self::same($admin['email'], $email);
    }

    /** @throws ValidationException si ce numéro ne peut pas se connecter avec cette adresse */
    public static function check(string $phone, string $email): void
    {
        if (self::isAdmin($phone, $email)) {
            return;
        }
        $user = User::firstWhere('phone', $phone);

        if (Phone::normalize(config('platform.admin.phone')) === $phone || ($user && ! $user->email)) {
            self::refuse('Ce numéro ne peut pas se connecter avec cette adresse. Écrivez à l\'équipe Tripizi sur WhatsApp.');
        }
        if ($user && ! self::same($user->email, $email)) {
            self::refuse('Ce numéro est lié à une autre adresse e-mail. Utilisez-la, ou écrivez à l\'équipe Tripizi sur WhatsApp.');
        }
        if (! $user && User::where('email', $email)->exists()) {
            self::refuse('Cette adresse e-mail est déjà liée à un autre numéro.');
        }
    }

    /** Compte ouvert par un code juste. */
    public static function user(string $phone, string $email): User
    {
        if (self::isAdmin($phone, $email)) {
            // Adresse déjà utilisée pour un essai avec un autre numéro : elle revient à l'admin
            User::where('email', $email)->where('phone', '!=', $phone)->update(['email' => null]);
        }
        $user = User::firstOrCreate(['phone' => $phone], ['role' => UserRole::Agent, 'email' => $email]);

        if (self::isAdmin($phone, $email)) {
            $user->update(['role' => UserRole::Admin, 'email' => $email]);
        }

        return $user;
    }

    /**
     * Compte d'un vendeur, préparé par l'équipe. Un compte ouvert par quelqu'un d'autre avec ce
     * numéro (jamais vérifié par SMS) perd son accès avant de devenir un compte vendeur.
     */
    public static function owner(string $name, string $phone, ?string $email): User
    {
        $owner = User::firstOrCreate(['phone' => $phone], ['name' => $name, 'role' => UserRole::Partner]);
        if ($owner->role === UserRole::Admin) {
            return $owner;
        }
        $email = $email ? mb_strtolower($email) : null;

        if (self::enabled()) {
            $unproven = $owner->role !== UserRole::Partner && ! $owner->phone_verified_at;
            $changed = $email && ! self::same((string) $owner->email, $email);
            if ($unproven || $changed) {
                $owner->tokens()->delete();
                $owner->email = $unproven ? null : $owner->email;
            }
        }
        if ($email) {
            if (User::where('email', $email)->whereKeyNot($owner->id)->exists()) {
                throw ValidationException::withMessages(['owner_email' => 'Cette adresse e-mail est déjà liée à un autre compte.']);
            }
            $owner->email = $email;
        }
        $owner->fill(['role' => UserRole::Partner, 'is_active' => true])->save();

        return $owner;
    }

    private static function same(string $a, string $b): bool
    {
        return mb_strtolower(trim($a)) === mb_strtolower(trim($b));
    }

    private static function refuse(string $message): never
    {
        throw ValidationException::withMessages(['email' => $message]);
    }
}
