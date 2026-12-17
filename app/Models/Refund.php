<?php

namespace App\Models;

use App\Enums\RefundDestination;
use App\Enums\RefundStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Refund extends Model
{
    protected $guarded = ['id'];

    protected $casts = [
        'status' => RefundStatus::class,
        'refund_destination' => RefundDestination::class,
        'amount' => 'decimal:2',
        'converted_loyalty_points' => 'integer',
        'restored_loyalty_points' => 'integer',
        'conversion_rate' => 'integer',
        'refunded_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function payment(): BelongsTo
    {
        return $this->belongsTo(Payment::class);
    }

    public function processor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'processed_by');
    }
}
