<?php

namespace App\Support;

/**
 * Numéros béninois. Depuis le 30 novembre 2024, ils ont 10 chiffres et commencent par 01 :
 * l'ancien +229 97 00 00 00 devient +229 01 97 00 00 00.
 */
final class Phone
{
    /** Format attendu partout (validation et base). */
    public const PATTERN = '/^\+22901\d{8}$/';

    public const RULE = 'regex:'.self::PATTERN;

    public const MESSAGE = 'Numéro au format +229 01 suivi de 8 chiffres.';

    /**
     * Met un numéro béninois au format +22901XXXXXXXX : espaces, points, tirets et 00229 acceptés,
     * ancien numéro à 8 chiffres complété par 01. Toute autre valeur (numéro étranger, saisie
     * incomplète) est rendue telle quelle, pour que la validation la signale.
     */
    public static function normalize(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }
        $clean = preg_replace('/[\s.\-()]/', '', $value);
        $clean = preg_replace('/^00/', '+', $clean);

        if (preg_match('/^(?:\+?229)?(01\d{8})$/', $clean, $m)) {
            return '+229'.$m[1];
        }
        if (preg_match('/^(?:\+?229)?(\d{8})$/', $clean, $m)) {
            return '+22901'.$m[1];
        }

        return $value;
    }

    public static function isValid(?string $value): bool
    {
        return $value !== null && preg_match(self::PATTERN, $value) === 1;
    }
}
