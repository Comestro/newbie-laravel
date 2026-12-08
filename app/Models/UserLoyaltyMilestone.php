<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserLoyaltyMilestone extends Model
{
    protected $guarded = ['id'];

    protected $casts = [
        'lifetime_spending_at_achievement' => 'decimal:2',
        'reward_points_awarded' => 'integer',
        'reward_reversed' => 'boolean',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function milestone(): BelongsTo
    {
        return $this->belongsTo(LoyaltyMilestone::class, 'loyalty_milestone_id');
    }

    public function qualifyingOrder(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'qualifying_order_id');
    }
}

