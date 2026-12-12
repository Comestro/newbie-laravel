<?php

namespace App\Models;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class Order extends Model
{
    use HasFactory;

    protected $guarded = ['id'];

    protected $casts = [
        'status' => OrderStatus::class,
        'payment_status' => PaymentStatus::class,
        'payment_method' => PaymentMethod::class,
        'confirmed_at' => 'datetime',
        'shipped_at' => 'datetime',
        'delivered_at' => 'datetime',
        'cancelled_at' => 'datetime',
        'total_amount' => 'decimal:2',
        'refunded_amount' => 'decimal:2',
        'subtotal' => 'decimal:2',
        'discount' => 'decimal:2',
        'coupon_discount' => 'decimal:2',
        'delivery_fee' => 'decimal:2',
        'address' => 'array',
        'is_b2b' => 'boolean',

    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function retailerProfile(): BelongsTo
    {
        return $this->belongsTo(RetailerProfile::class);
    }

    public function placedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'placed_by_user_id');
    }

    public function address(): BelongsTo
    {
        return $this->belongsTo(Address::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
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

    public function latestPayment(): HasOne
    {
        return $this->hasOne(Payment::class)->latestOfMany();
    }

    public function invoice(): HasOne
    {
        return $this->hasOne(Invoice::class);
    }

    /**
     * Build 7d, 30d, 12m chart series and status breakdown (optionally scoped to one user).
     */
    public static function analyticsFor(?int $userId = null): array
    {
        $orders = static::query()
            ->select(['id', 'total_amount', 'status', 'created_at'])
            ->when($userId !== null, fn ($q) => $q->where('user_id', $userId))
            ->where('created_at', '>=', now()->subMonths(11)->startOfMonth())
            ->get();

        $statusCounts = static::query()
            ->when($userId !== null, fn ($q) => $q->where('user_id', $userId))
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status')
            ->map(fn ($v) => (int) $v)
            ->toArray();

        $categoryBreakdown = DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->leftJoin('products', 'products.id', '=', 'order_items.product_id')
            ->leftJoin('categories', 'categories.id', '=', 'products.category_id')
            ->when($userId !== null, fn ($q) => $q->where('orders.user_id', $userId))
            ->where('orders.status', '!=', OrderStatus::CANCELLED->value)
            ->selectRaw("COALESCE(categories.name, 'Other') as name, SUM(order_items.total) as amount, SUM(order_items.quantity) as units, COUNT(DISTINCT order_items.order_id) as orders")
            ->groupByRaw("COALESCE(categories.name, 'Other')")
            ->orderByDesc('amount')
            ->get()
            ->map(fn ($row) => [
                'name' => $row->name,
                'amount' => round((float) $row->amount, 2),
                'units' => (int) $row->units,
                'orders' => (int) $row->orders,
            ])
            ->values()
            ->all();

        return [
            'charts' => [
                '7d' => static::buildPeriodSeries($orders, 7, 'day'),
                '30d' => static::buildPeriodSeries($orders, 30, 'day'),
                '12m' => static::buildPeriodSeries($orders, 12, 'month'),
            ],
            'statusCounts' => $statusCounts,
            'categoryBreakdown' => $categoryBreakdown,
        ];
    }

    private static function buildPeriodSeries(Collection $orders, int $count, string $unit): array
    {
        $isMonth = $unit === 'month';
        $start = $isMonth
            ? now()->subMonths($count - 1)->startOfMonth()
            : now()->subDays($count - 1)->startOfDay();
        $groupFormat = $isMonth ? 'Y-m' : 'Y-m-d';
        $labelFormat = $isMonth ? 'M Y' : 'd M';

        $grouped = $orders
            ->filter(fn ($o) => $o->created_at && $o->created_at->gte($start))
            ->groupBy(fn ($o) => $o->created_at->format($groupFormat));

        $series = [];
        for ($i = 0; $i < $count; $i++) {
            $cursor = $isMonth ? $start->copy()->addMonths($i) : $start->copy()->addDays($i);
            $bucket = $grouped->get($cursor->format($groupFormat), collect());
            $revenue = $bucket->filter(function (Order $o) {
                $status = $o->status instanceof \BackedEnum ? $o->status->value : (string) $o->status;

                return strtoupper($status) !== OrderStatus::CANCELLED->value;
            })->sum('total_amount');

            $series[] = [
                'label' => $cursor->format($labelFormat),
                'orders' => $bucket->count(),
                'revenue' => round((float) $revenue, 2),
            ];
        }

        return $series;
    }
}
