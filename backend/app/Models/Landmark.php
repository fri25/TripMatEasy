<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Lieu de référence d'une ville (plage, centre historique…), modifiable par l'admin. */
class Landmark extends Model
{
    protected $fillable = ['city_id', 'name', 'latitude', 'longitude', 'position'];

    protected function casts(): array
    {
        return ['latitude' => 'float', 'longitude' => 'float', 'position' => 'integer'];
    }

    public function city(): BelongsTo
    {
        return $this->belongsTo(City::class);
    }
}
