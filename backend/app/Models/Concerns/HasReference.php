<?php

namespace App\Models\Concerns;

use Illuminate\Support\Str;

/**
 * Génère une référence lisible et unique à la création (ex. RES-7K3Q9F2A).
 * La classe utilisatrice définit la constante REFERENCE_PREFIX.
 */
trait HasReference
{
    protected static function bootHasReference(): void
    {
        static::creating(function ($model) {
            $model->reference ??= static::REFERENCE_PREFIX.'-'.Str::upper(Str::random(8));
        });
    }
}
