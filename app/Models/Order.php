<?php

namespace App\Models;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use Carbon\CarbonInterface;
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
        'paid_amount' => 'decimal:2',
        'refunded_amount' => 'decimal:2',
        'subtotal' => 'decimal:2',
        'discount' => 'decimal:2',
        'coupon_discount' => 'decimal:2',
        'delivery_fee' => 'decimal:2',
        'address' => 'array',

    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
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

    public function latestPayment(): HasOne
    {
        return $this->hasOne(Payment::class)->latestOfMany();
    }

    public function invoice(): HasOne
    {
        return $this->hasOne(Invoice::class);
    }

    public function payLaterTransactions(): HasMany
    {
        return $this->hasMany(PayLaterTransaction::class);
    }

    public function refunds(): HasMany
    {
        return $this->hasMany(Refund::class);
    }

    public function latestRefund(): HasOne
    {
        return $this->hasOne(Refund::class)->latestOfMany();
    }

    /**
     * Build 7d, 30d, 12m chart series and status breakdown (optionally scoped to one user).
     */
    public static function analyticsFor(?int $userId = null): array
    {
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

        $dailyBuckets = static::queryPeriodBuckets($userId, now()->subDays(29)->startOfDay(), 'day');
        $monthlyBuckets = static::queryPeriodBuckets($userId, now()->subMonths(11)->startOfMonth(), 'month');

        return [
            'charts' => [
                '7d' => static::fillPeriodSeries($dailyBuckets, 7, 'day'),
                '30d' => static::fillPeriodSeries($dailyBuckets, 30, 'day'),
                '12m' => static::fillPeriodSeries($monthlyBuckets, 12, 'month'),
            ],
            'statusCounts' => $statusCounts,
            'categoryBreakdown' => $categoryBreakdown,
        ];
    }

    private static function queryPeriodBuckets(?int $userId, CarbonInterface $start, string $unit): Collection
    {
        $driver = DB::connection()->getDriverName();
        $isMonth = $unit === 'month';

        $bucketExpr = match ($driver) {
            'sqlite' => $isMonth ? "strftime('%Y-%m', created_at)" : "strftime('%Y-%m-%d', created_at)",
            default => $isMonth ? "DATE_FORMAT(created_at, '%Y-%m')" : "DATE_FORMAT(created_at, '%Y-%m-%d')",
        };

        $cancelled = OrderStatus::CANCELLED->value;

        return static::query()
            ->when($userId !== null, fn ($q) => $q->where('user_id', $userId))
            ->where('created_at', '>=', $start)
            ->selectRaw("{$bucketExpr} as bucket, COUNT(*) as orders_count, COALESCE(SUM(CASE WHEN UPPER(status) != ? THEN total_amount ELSE 0 END), 0) as revenue_sum", [$cancelled])
            ->groupByRaw($bucketExpr)
            ->get()
            ->keyBy('bucket');
    }

    private static function fillPeriodSeries(Collection $buckets, int $count, string $unit): array
    {
        $isMonth = $unit === 'month';
        $start = $isMonth
            ? now()->subMonths($count - 1)->startOfMonth()
            : now()->subDays($count - 1)->startOfDay();
        $groupFormat = $isMonth ? 'Y-m' : 'Y-m-d';
        $labelFormat = $isMonth ? 'M Y' : 'd M';

        $series = [];
        for ($i = 0; $i < $count; $i++) {
            $cursor = $isMonth ? $start->copy()->addMonths($i) : $start->copy()->addDays($i);
            $row = $buckets->get($cursor->format($groupFormat));

            $series[] = [
                'label' => $cursor->format($labelFormat),
                'orders' => (int) ($row?->orders_count ?? 0),
                'revenue' => round((float) ($row?->revenue_sum ?? 0), 2),
            ];
        }

        return $series;
    }
}
