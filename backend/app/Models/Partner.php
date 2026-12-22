<?php

namespace App\Models;

use App\Enums\PartnerStatus;
use App\Enums\PartnerType;
use App\Enums\PaymentMethod;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * Établissement partenaire : hôtel, restaurant ou maquis.
 */
class Partner extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'owner_id', 'city_id', 'type', 'name', 'slug', 'description', 'district', 'address',
        'latitude', 'longitude', 'phone', 'whatsapp', 'payout_phone', 'payout_method',
        'opening_hours', 'is_open', 'delivers_to_hotel', 'delivery_fee', 'commission_rate',
    ];

    /** Jamais exposés dans le catalogue public ; rendus visibles pour le partenaire et l'admin. */
    public const PRIVATE_FIELDS = ['payout_phone', 'payout_method', 'commission_rate', 'owner_id', 'verified_by'];

    protected $hidden = ['payout_phone', 'payout_method', 'commission_rate', 'owner_id', 'verified_by', 'deleted_at'];

    protected function casts(): array
    {
        return [
            'type' => PartnerType::class,
            'status' => PartnerStatus::class,
            'payout_method' => PaymentMethod::class,
            'opening_hours' => 'array',
            'delivers_to_hotel' => 'boolean',
            'is_open' => 'boolean',
            'commission_rate' => 'decimal:2',
            'rating_avg' => 'decimal:2',
            'verified_at' => 'datetime',
        ];
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status', PartnerStatus::Active);
    }

    public function scopeHotels(Builder $query): Builder
    {
        return $query->where('type', PartnerType::Hotel);
    }

    public function scopeEateries(Builder $query): Builder
    {
        return $query->whereIn('type', [PartnerType::Restaurant, PartnerType::Maquis, PartnerType::Stand]);
    }

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    public function city(): BelongsTo
    {
        return $this->belongsTo(City::class);
    }

    public function amenities(): BelongsToMany
    {
        return $this->belongsToMany(Amenity::class);
    }

    public function photos(): MorphMany
    {
        return $this->morphMany(Photo::class, 'photoable')->orderBy('position');
    }

    public function roomTypes(): HasMany
    {
        return $this->hasMany(RoomType::class);
    }

    public function menuCategories(): HasMany
    {
        return $this->hasMany(MenuCategory::class)->orderBy('position');
    }

    public function menuItems(): HasMany
    {
        return $this->hasMany(MenuItem::class);
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }

    public function payouts(): HasMany
    {
        return $this->hasMany(Payout::class);
    }
}
