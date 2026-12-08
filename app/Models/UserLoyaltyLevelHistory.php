<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserLoyaltyLevelHistory extends Model
{
    protected $guarded = ['id'];

    protected $casts = [
        'lifetime_spending_at_upgrade' => 'decimal:2',
        'reward_points_awarded' => 'integer',
        'reward_issued' => 'boolean',
        'reward_reversed' => 'boolean',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function level(): BelongsTo
    {
        return $this->belongsTo(LoyaltyLevel::class, 'loyalty_level_id');
    }

    public function qualifyingOrder(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'qualifying_order_id');
    }
}

