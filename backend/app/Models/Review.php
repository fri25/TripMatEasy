<?php

namespace App\Models;

use App\Enums\ReviewStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

class Review extends Model
{
    protected $fillable = ['user_id', 'partner_id', 'rating', 'comment', 'status', 'moderated_by'];

    protected function casts(): array
    {
        return ['status' => ReviewStatus::class];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function partner(): BelongsTo
    {
        return $this->belongsTo(Partner::class);
    }

    /** Booking ou Order payé(e) : garantit que seuls les clients ayant payé notent. */
    public function reviewable(): MorphTo
    {
        return $this->morphTo();
    }

    public static function refreshPartnerRating(int $partnerId): void
    {
        $published = static::where('partner_id', $partnerId)->where('status', ReviewStatus::Published);
        Partner::whereKey($partnerId)->update([
            'rating_avg' => round((float) $published->avg('rating'), 2),
            'reviews_count' => $published->count(),
        ]);
    }
}
