<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RoomAvailability extends Model
{
    public $timestamps = false;

    protected $fillable = ['room_type_id', 'date', 'available', 'price_override'];

    protected function casts(): array
    {
        return ['date' => 'date'];
    }

    public function roomType(): BelongsTo
    {
        return $this->belongsTo(RoomType::class);
    }
}
