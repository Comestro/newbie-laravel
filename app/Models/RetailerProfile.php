<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class RetailerProfile extends Model
{
    use HasFactory;

    protected $table = 'retailer_profiles';

    protected $guarded = ['id'];

    protected $casts = [
        'approved_at' => 'datetime',
        'current_balance' => 'decimal:2',
        'coin_balance' => 'integer',
        'credit_limit' => 'decimal:2',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function productMoqs(): HasMany
    {
        return $this->hasMany(RetailerProductMoq::class);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function ledgerEntries(): HasMany
    {
        return $this->hasMany(LedgerEntry::class);
    }

    public function coinTransactions(): HasMany
    {
        return $this->hasMany(CoinTransaction::class);
    }

    public function dueAmount(): float
    {
        return round(max(0.0, (float) $this->current_balance), 2);
    }

    public function advanceAmount(): float
    {
        return round(max(0.0, -(float) $this->current_balance), 2);
    }

    public function balanceStatus(): string
    {
        $balance = round((float) $this->current_balance, 2);

        if ($balance > 0) {
            return 'DUE';
        }

        if ($balance < 0) {
            return 'ADVANCE';
        }

        return 'SETTLED';
    }
}
