<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class LoyaltyLevel extends Model
{
    protected $guarded = ['id'];

    protected $casts = [
        'minimum_lifetime_spending' => 'decimal:2',
        'reward_points' => 'integer',
        'reward_enabled' => 'boolean',
        'sort_order' => 'integer',
        'is_active' => 'boolean',
    ];

    protected static function boot()
    {
        parent::boot();

        static::saving(function (LoyaltyLevel $level) {
            if (empty($level->slug)) {
                $level->slug = Str::slug($level->name);
            }
        });
    }

    public function scopeActive($query)
    {
        return $query->where('is_active', true);
    }

    public function scopeOrdered($query)
    {
        return $query->orderBy('minimum_lifetime_spending')->orderBy('sort_order')->orderBy('id');
    }

    public function histories(): HasMany
    {
        return $this->hasMany(UserLoyaltyLevelHistory::class);
    }
}

