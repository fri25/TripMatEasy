<?php

namespace App\Http\Middleware;

use App\Support\Phone;
use Illuminate\Foundation\Http\Middleware\TransformsRequest;

/**
 * Les numéros saisis (phone, *_phone, whatsapp, y compris dans des listes) sont mis au format
 * +22901XXXXXXXX avant la validation : un ancien numéro à 8 chiffres est complété par 01.
 */
class NormalizePhoneNumbers extends TransformsRequest
{
    protected function transform($key, $value)
    {
        $field = (string) str($key)->afterLast('.');

        return is_string($value) && preg_match('/^(phone|whatsapp|\w+_phone)$/', $field)
            ? Phone::normalize($value)
            : $value;
    }
}
