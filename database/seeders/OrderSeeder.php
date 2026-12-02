<?php

namespace Database\Seeders;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\Invoice;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Database\Seeder;

class OrderSeeder extends Seeder
{
    public function run(): void
    {
        $variants = ProductVariant::with('product')->where('stock', '>', 0)->get();
        if ($variants->isEmpty()) {
            return;
        }

        $customers = User::where('role', UserRole::USER)->with('addresses')->get();
        $retailers = User::where('role', UserRole::RETAILER)->with('addresses')->get();
        $users = $customers->concat($retailers)->values();

        if ($users->isEmpty()) {
            return;
        }

        $scenarios = [
            [
                'order_number' => 'ORD-DEMO-1001',
                'status' => OrderStatus::DELIVERED,
                'payment_status' => PaymentStatus::PAID,
                'payment_method' => PaymentMethod::ONLINE,
                'days_ago' => 12,
                'coupon_code' => 'WELCOME10',
                'coupon_discount' => 45,
            ],
            [
                'order_number' => 'ORD-DEMO-1002',
                'status' => OrderStatus::DELIVERED,
                'payment_status' => PaymentStatus::PAID,
                'payment_method' => PaymentMethod::COD,
                'days_ago' => 9,
                'coupon_code' => null,
                'coupon_discount' => 0,
            ],
            [
                'order_number' => 'ORD-DEMO-1003',
                'status' => OrderStatus::SHIPPED,
                'payment_status' => PaymentStatus::PAID,
                'payment_method' => PaymentMethod::ONLINE,
                'days_ago' => 4,
                'coupon_code' => null,
                'coupon_discount' => 0,
            ],
            [
                'order_number' => 'ORD-DEMO-1004',
                'status' => OrderStatus::CONFIRMED,
                'payment_status' => PaymentStatus::PENDING,
                'payment_method' => PaymentMethod::COD,
                'days_ago' => 2,
                'coupon_code' => 'DAIRY50',
                'coupon_discount' => 50,
            ],
            [
                'order_number' => 'ORD-DEMO-1005',
                'status' => OrderStatus::PENDING,
                'payment_status' => PaymentStatus::PENDING,
                'payment_method' => PaymentMethod::COD,
                'days_ago' => 1,
                'coupon_code' => null,
                'coupon_discount' => 0,
            ],
            [
                'order_number' => 'ORD-DEMO-1006',
                'status' => OrderStatus::CANCELLED,
                'payment_status' => PaymentStatus::PENDING,
                'payment_method' => PaymentMethod::COD,
                'days_ago' => 6,
                'coupon_code' => null,
                'coupon_discount' => 0,
            ],
            [
                'order_number' => 'ORD-RETAILER-101',
                'user_email' => 'retailer@newbie.com',
                'status' => OrderStatus::DELIVERED,
                'payment_status' => PaymentStatus::PAID,
                'payment_method' => PaymentMethod::ONLINE,
                'days_ago' => 15,
                'coupon_code' => 'BULK15',
                'coupon_discount' => 250,
            ],
            [
                'order_number' => 'ORD-RETAILER-102',
                'user_email' => 'retailer@newbie.com',
                'status' => OrderStatus::DELIVERED,
                'payment_status' => PaymentStatus::PAID,
                'payment_method' => PaymentMethod::COD,
                'days_ago' => 8,
                'coupon_code' => null,
                'coupon_discount' => 0,
            ],
            [
                'order_number' => 'ORD-RETAILER-103',
                'user_email' => 'retailer@newbie.com',
                'status' => OrderStatus::SHIPPED,
                'payment_status' => PaymentStatus::PAID,
                'payment_method' => PaymentMethod::ONLINE,
                'days_ago' => 3,
                'coupon_code' => 'FRESH100',
                'coupon_discount' => 100,
            ],
            [
                'order_number' => 'ORD-RETAILER-104',
                'user_email' => 'retailer@newbie.com',
                'status' => OrderStatus::PENDING,
                'payment_status' => PaymentStatus::PENDING,
                'payment_method' => PaymentMethod::COD,
                'days_ago' => 1,
                'coupon_code' => null,
                'coupon_discount' => 0,
            ],
        ];

        $usersByEmail = $users->keyBy('email');

        foreach ($scenarios as $index => $scenario) {
            if (Order::where('order_number', $scenario['order_number'])->exists()) {
                continue;
            }

            $user = isset($scenario['user_email'])
                ? ($usersByEmail->get($scenario['user_email']) ?? $users[$index % $users->count()])
                : $users[$index % $users->count()];
            $isRetailer = $user->isRetailer();
            $address = $user->addresses->first();

            $selectedVariants = $variants->slice(($index * 2) % max(1, $variants->count() - 2), 2);
            if ($selectedVariants->isEmpty()) {
                $selectedVariants = $variants->take(1);
            }

            $subtotal = 0;
            $lineItems = [];

            foreach ($selectedVariants as $variant) {
                $qty = $isRetailer ? max(2, (int) ($variant->min_bulk_qty ?? 2)) : 2;
                $price = $isRetailer && $variant->bulk_price !== null
                    ? (float) $variant->bulk_price
                    : (float) $variant->retail_price;
                $lineTotal = round($price * $qty, 2);
                $subtotal += $lineTotal;

                $lineItems[] = [
                    'variant' => $variant,
                    'quantity' => $qty,
                    'price' => $price,
                    'total' => $lineTotal,
                ];
            }

            $deliveryFee = $subtotal >= 499 ? 0 : 40;
            $couponDiscount = min($subtotal, (float) $scenario['coupon_discount']);
            $totalAmount = max(0, round($subtotal + $deliveryFee - $couponDiscount, 2));
            $createdAt = now()->subDays($scenario['days_ago']);

            $order = Order::create([
                'user_id' => $user->id,
                'address_id' => $address?->id,
                'order_number' => $scenario['order_number'],
                'subtotal' => $subtotal,
                'discount' => $couponDiscount,
                'coupon_code' => $scenario['coupon_code'],
                'coupon_discount' => $couponDiscount,
                'delivery_fee' => $deliveryFee,
                'total_amount' => $totalAmount,
                'status' => $scenario['status'],
                'payment_status' => $scenario['payment_status'],
                'payment_method' => $scenario['payment_method'],
                'address' => $address ? [
                    'recipient_name' => $user->name,
                    'phone' => $address->phone ?? $user->phone ?? '9876543210',
                    'line1' => $address->line1,
                    'line2' => $address->line2,
                    'city' => $address->city,
                    'state' => $address->state,
                    'pincode' => $address->pincode,
                ] : [
                    'recipient_name' => $user->name,
                    'phone' => $user->phone ?? '9876543210',
                    'line1' => 'Station Road',
                    'city' => 'Patna',
                    'state' => 'Bihar',
                    'pincode' => '800001',
                ],
                'confirmed_at' => in_array($scenario['status'], [OrderStatus::CONFIRMED, OrderStatus::SHIPPED, OrderStatus::DELIVERED], true) ? $createdAt->copy()->addHours(1) : null,
                'shipped_at' => in_array($scenario['status'], [OrderStatus::SHIPPED, OrderStatus::DELIVERED], true) ? $createdAt->copy()->addHours(6) : null,
                'delivered_at' => $scenario['status'] === OrderStatus::DELIVERED ? $createdAt->copy()->addDays(1) : null,
                'cancelled_at' => $scenario['status'] === OrderStatus::CANCELLED ? $createdAt->copy()->addHours(2) : null,
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ]);

            foreach ($lineItems as $item) {
                $variant = $item['variant'];
                OrderItem::create([
                    'order_id' => $order->id,
                    'product_id' => $variant->product_id,
                    'variant_id' => $variant->id,
                    'product_name' => $variant->product?->name ?? 'Product',
                    'variant_name' => $variant->unit_size ?: $variant->variant_name,
                    'quantity' => $item['quantity'],
                    'price' => $item['price'],
                    'total' => $item['total'],
                ]);
            }

            $isOnline = $scenario['payment_method'] === PaymentMethod::ONLINE;
            $isPaid = $scenario['payment_status'] === PaymentStatus::PAID;

            Payment::create([
                'order_id' => $order->id,
                'user_id' => $user->id,
                'gateway' => $isOnline ? 'razorpay' : 'cod',
                'method' => $scenario['payment_method'],
                'status' => $scenario['payment_status'],
                'amount' => $totalAmount,
                'currency' => 'INR',
                'gateway_order_id' => $isOnline ? 'order_demo_' . $order->id : null,
                'gateway_payment_id' => $isOnline && $isPaid ? 'pay_demo_' . $order->id : null,
                'paid_at' => $isPaid ? $createdAt->copy()->addMinutes(5) : null,
            ]);

            if (in_array($scenario['status'], [OrderStatus::CONFIRMED, OrderStatus::SHIPPED, OrderStatus::DELIVERED], true)) {
                Invoice::generateFromOrder($order);
            }
        }
    }
}
