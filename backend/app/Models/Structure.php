<?php

namespace App\Models;

use App\Enums\StructureType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Structure extends Model
{
    protected $fillable = ['name', 'type', 'acronym', 'ifu', 'address', 'phone', 'email'];

    protected function casts(): array
    {
        return ['type' => StructureType::class];
    }

    public function managers(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function groupBookings(): HasMany
    {
        return $this->hasMany(GroupBooking::class);
    }
}
