<?php

namespace App\Actions;

use App\Enums\LedgerEntryType;
use App\Enums\LedgerSourceType;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\RetailerProductMoq;
use App\Models\RetailerProfile;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CreateOrderAction
{
    public function __construct(public RecordPaymentAction $recordPaymentAction) {}

    /**
     * Atomically create a B2B wholesale order, validate global/custom MOQs,
     * debit the retailer's Khata ledger, and optionally record an immediate payment.
     *
     * @param  array<int, array{product_id: int, variant_id?: int|null, quantity: int}>  $items
     */
    public function execute(
        RetailerProfile $retailerProfile,
        array $items,
        ?User $actor = null,
        ?string $notes = null,
        ?float $immediatePaymentAmount = null,
        PaymentMethod $immediatePaymentMethod = PaymentMethod::CASH,
        ?string $paymentReference = null,
        ?string $paymentNotes = null,
        ?int $addressId = null,
        bool $requireVerifiedKyc = true,
    ): Order {
        if (empty($items)) {
            throw ValidationException::withMessages([
                'items' => 'At least one product must be ordered.',
            ]);
        }

        return DB::transaction(function () use (
            $retailerProfile,
            $items,
            $actor,
            $notes,
            $immediatePaymentAmount,
            $immediatePaymentMethod,
            $paymentReference,
            $paymentNotes,
            $addressId,
            $requireVerifiedKyc
        ): Order {
            $lockedProfile = RetailerProfile::query()
                ->with('user')
                ->whereKey($retailerProfile->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($requireVerifiedKyc && ! $lockedProfile->user?->isKycApproved()) {
                throw ValidationException::withMessages([
                    'retailer' => 'Retailer KYC must be verified before placing wholesale orders.',
                ]);
            }

            $normalizedLines = $this->normalizeLines($items);
            $productIds = array_values(array_unique(array_column($normalizedLines, 'product_id')));
            sort($productIds);

            $variantIds = array_values(array_unique(array_filter(array_column($normalizedLines, 'variant_id'))));
            sort($variantIds);

            $products = Product::query()
                ->whereIn('id', $productIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $variants = ! empty($variantIds)
                ? ProductVariant::query()
                    ->whereIn('id', $variantIds)
                    ->orderBy('id')
                    ->lockForUpdate()
                    ->get()
                    ->keyBy('id')
                : collect();

            $moqOverrides = RetailerProductMoq::query()
                ->where('retailer_profile_id', $lockedProfile->id)
                ->whereIn('product_id', $productIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('product_id');

            $orderItemsData = [];
            $subtotal = 0.0;

            foreach ($normalizedLines as $index => $line) {
                $product = $products->get($line['product_id']);
                if ($product === null || ! $product->is_active) {
                    throw ValidationException::withMessages([
                        "items.{$index}.product_id" => 'Selected product is unavailable or inactive.',
                    ]);
                }

                $variant = null;
                if ($line['variant_id'] !== null) {
                    $variant = $variants->get($line['variant_id']);
                    if ($variant === null || (int) $variant->product_id !== (int) $product->id || ! $variant->is_active) {
                        throw ValidationException::withMessages([
                            "items.{$index}.variant_id" => "Selected variant for {$product->name} is unavailable.",
                        ]);
                    }
                }

                $moqOverride = $moqOverrides->get($product->id);
                $effectiveMinQty = max(1, (int) ($moqOverride?->min_qty ?? $product->default_min_qty ?? 1));
                $quantity = (int) $line['quantity'];

                if ($quantity < $effectiveMinQty) {
                    throw ValidationException::withMessages([
                        "items.{$index}.quantity" => "Minimum order quantity for {$product->name} is {$effectiveMinQty}.",
                    ]);
                }

                if ($variant !== null) {
                    if ((int) $variant->stock < $quantity) {
                        throw ValidationException::withMessages([
                            "items.{$index}.quantity" => "Insufficient stock for {$product->name} ({$variant->unit_size}). Available: {$variant->stock}.",
                        ]);
                    }

                    $variant->decrement('stock', $quantity);
                }

                $unitPrice = round((float) (
                    $moqOverride?->custom_price
                    ?? ($variant !== null ? ($variant->bulk_price ?? $variant->retail_price ?? $product->price) : $product->price)
                ), 2);

                $lineTotal = round($unitPrice * $quantity, 2);
                $subtotal = round($subtotal + $lineTotal, 2);

                $orderItemsData[] = [
                    'product_id' => $product->id,
                    'variant_id' => $variant?->id,
                    'product_name' => $product->name,
                    'variant_name' => $variant?->variant_name ?? ($product->unit ?: 'Standard'),
                    'unit' => $variant?->unit_size ?? ($product->unit ?: 'unit'),
                    'quantity' => $quantity,
                    'price' => $unitPrice,
                    'total' => $lineTotal,
                ];
            }

            $orderNumber = $this->generateOrderNumber();

            $order = Order::query()->create([
                'user_id' => $lockedProfile->user_id,
                'retailer_profile_id' => $lockedProfile->id,
                'placed_by_user_id' => $actor?->id ?? $lockedProfile->user_id,
                'address_id' => $addressId,
                'order_number' => $orderNumber,
                'is_b2b' => true,
                'subtotal' => $subtotal,
                'total_amount' => $subtotal,
                'status' => OrderStatus::PENDING,
                'payment_status' => PaymentStatus::PENDING,
                'payment_method' => ($immediatePaymentAmount !== null && $immediatePaymentAmount > 0)
                    ? $immediatePaymentMethod
                    : PaymentMethod::CASH,
                'notes' => $notes,
            ]);

            foreach ($orderItemsData as $itemData) {
                OrderItem::query()->create([
                    'order_id' => $order->id,
                    ...$itemData,
                ]);
            }

            $newBalance = round((float) $lockedProfile->current_balance + $subtotal, 2);
            $lockedProfile->current_balance = $newBalance;
            $lockedProfile->save();

            LedgerEntry::query()->create([
                'retailer_profile_id' => $lockedProfile->id,
                'user_id' => $lockedProfile->user_id,
                'type' => LedgerEntryType::Debit,
                'entry_type' => LedgerSourceType::Order,
                'amount' => $subtotal,
                'balance_after' => $newBalance,
                'order_id' => $order->id,
                'description' => "Wholesale Order #{$orderNumber}",
                'created_by' => $actor?->id ?? $lockedProfile->user_id,
                'recorded_at' => now(),
            ]);

            if ($immediatePaymentAmount !== null && $immediatePaymentAmount > 0) {
                $this->recordPaymentAction->execute(
                    retailerProfile: $lockedProfile,
                    amount: $immediatePaymentAmount,
                    method: $immediatePaymentMethod,
                    order: $order,
                    recordedBy: $actor ?? $lockedProfile->user,
                    referenceNumber: $paymentReference,
                    notes: $paymentNotes ?? "Immediate payment with Order #{$orderNumber}",
                );
            }

            return $order->load(['items', 'ledgerEntries', 'payments', 'retailerProfile']);
        });
    }

    /**
     * @param  array<int, array{product_id: int, variant_id?: int|null, quantity: int}>  $items
     * @return array<int, array{product_id: int, variant_id: int|null, quantity: int}>
     */
    private function normalizeLines(array $items): array
    {
        $merged = [];

        foreach ($items as $item) {
            $productId = (int) ($item['product_id'] ?? 0);
            $variantId = isset($item['variant_id']) && $item['variant_id'] !== '' ? (int) $item['variant_id'] : null;
            $quantity = (int) ($item['quantity'] ?? 0);
            $key = $productId.':'.($variantId ?? 'none');

            if (! isset($merged[$key])) {
                $merged[$key] = [
                    'product_id' => $productId,
                    'variant_id' => $variantId,
                    'quantity' => $quantity,
                ];
            } else {
                $merged[$key]['quantity'] += $quantity;
            }
        }

        return array_values($merged);
    }

    private function generateOrderNumber(): string
    {
        return 'B2B-'.now()->format('Ymd').'-'.strtoupper(Str::random(6));
    }
}
