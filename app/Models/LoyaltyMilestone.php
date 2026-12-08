<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class LoyaltyMilestone extends Model
{
    protected $guarded = ['id'];

    protected $casts = [
        'spending_threshold' => 'decimal:2',
        'reward_points' => 'integer',
        'is_active' => 'boolean',
    ];

    public function scopeActive($query)
    {
        return $query->where('is_active', true);
    }

    public function scopeOrdered($query)
    {
        return $query->orderBy('spending_threshold')->orderBy('id');
    }

    public function userAchievements(): HasMany
    {
        return $this->hasMany(UserLoyaltyMilestone::class);
    }
}

