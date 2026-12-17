<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentPurpose;
use App\Enums\PaymentScope;
use App\Enums\PaymentStatus;
use App\Models\AuditLog;
use App\Models\LoyaltyTransaction;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class PaymentService
{
    public function __construct(
        private PayLaterService $payLater,
        private LifetimeShoppingService $lifetimeShopping,
        private RazorpayService $razorpay,
    ) {}

    public function generateReceiptNumber(Payment $payment): string
    {
        return 'RCP-'.str_pad((string) $payment->id, 8, '0', STR_PAD_LEFT);
    }

    public function recordOrderCodCollection(Order $order, int $actorId, ?string $notes = null): Payment
    {
        return DB::transaction(function () use ($order, $actorId, $notes) {
            /** @var Order $lockedOrder */
            $lockedOrder = Order::where('id', $order->id)->lockForUpdate()->firstOrFail();

            if ($lockedOrder->payment_method !== PaymentMethod::COD) {
                throw new \RuntimeException('COD collection can only be recorded for Cash on Delivery orders.');
            }
            if ($lockedOrder->status === OrderStatus::CANCELLED) {
                throw new \RuntimeException('Cannot record COD collection on a cancelled order.');
            }

            /** @var User $lockedUser */
            $lockedUser = User::where('id', $lockedOrder->user_id)->lockForUpdate()->firstOrFail();

            $existing = Payment::where('order_id', $lockedOrder->id)
                ->where('status', PaymentStatus::PAID->value)
                ->lockForUpdate()
                ->first();

            if ($existing) {
                $lockedOrder->update([
                    'paid_amount' => $lockedOrder->total_amount,
                    'payment_status' => PaymentStatus::PAID,
                ]);
                $this->lifetimeShopping->syncForUser($lockedUser, $lockedOrder->fresh());

                return $existing;
            }

            $amountPaise = PayLaterService::toPaise($lockedOrder->total_amount);
            $payment = Payment::create([
                'order_id' => $lockedOrder->id,
                'user_id' => $lockedOrder->user_id,
                'payment_scope' => PaymentScope::ORDER,
                'recorded_by' => $actorId,
                'gateway' => 'cod',
                'method' => PaymentMethod::COD,
                'status' => PaymentStatus::PAID,
                'amount' => PayLaterService::toRupees($amountPaise),
                'currency' => 'INR',
                'idempotency_key' => "cod:order:{$lockedOrder->id}:collected",
                'notes' => $notes ?: "COD collected for Order #{$lockedOrder->order_number}",
                'paid_at' => now(),
            ]);

            $payment->update(['receipt_number' => $this->generateReceiptNumber($payment)]);

            $lockedOrder->update([
                'paid_amount' => $lockedOrder->total_amount,
                'payment_status' => PaymentStatus::PAID,
            ]);

            AuditLog::create([
                'user_id' => $actorId,
                'action' => 'cod_payment_collected',
                'entity' => 'Payment',
                'entity_id' => $payment->id,
                'new_values' => [
                    'order_id' => $lockedOrder->id,
                    'amount' => (float) $payment->amount,
                    'receipt_number' => $payment->receipt_number,
                ],
                'ip_address' => request()?->ip(),
            ]);

            $this->lifetimeShopping->syncForUser($lockedUser, $lockedOrder->fresh());

            return $payment->fresh();
        });
    }

    public function recordPayLaterRepayment(
        int $userId,
        float $amount,
        PaymentMethod $method,
        int $recordedBy,
        ?string $transactionReference = null,
        ?string $notes = null,
        ?string $idempotencyKey = null,
        bool $confirmImmediately = true,
    ): Payment {
        $amountPaise = PayLaterService::toPaise($amount);
        if ($amountPaise <= 0) {
            throw new \InvalidArgumentException('Payment amount must be greater than zero.');
        }

        $isPendingCheque = $method === PaymentMethod::CHEQUE && ! $confirmImmediately;
        $status = $isPendingCheque ? PaymentStatus::PENDING : PaymentStatus::PAID;

        return DB::transaction(function () use (
            $userId,
            $amountPaise,
            $method,
            $recordedBy,
            $transactionReference,
            $notes,
            $idempotencyKey,
            $status
        ) {
            User::where('id', $userId)->lockForUpdate()->firstOrFail();

            if ($idempotencyKey) {
                $existing = Payment::where('idempotency_key', $idempotencyKey)->first();
                if ($existing) {
                    return $existing;
                }
            }

            $payment = Payment::create([
                'order_id' => null,
                'user_id' => $userId,
                'payment_scope' => PaymentScope::PAY_LATER,
                'recorded_by' => $recordedBy,
                'gateway' => 'offline',
                'method' => $method,
                'status' => $status,
                'amount' => PayLaterService::toRupees($amountPaise),
                'currency' => 'INR',
                'transaction_reference' => $transactionReference,
                'idempotency_key' => $idempotencyKey,
                'notes' => $notes,
                'paid_at' => $status === PaymentStatus::PAID ? now() : null,
            ]);

            if ($status === PaymentStatus::PAID) {
                $payment->update(['receipt_number' => $this->generateReceiptNumber($payment)]);
                $this->payLater->postRepayment($payment->fresh(), $recordedBy);
            }

            AuditLog::create([
                'user_id' => $recordedBy,
                'action' => 'pay_later_repayment_recorded',
                'entity' => 'Payment',
                'entity_id' => $payment->id,
                'new_values' => [
                    'target_user_id' => $userId,
                    'amount' => (float) $payment->amount,
                    'method' => $method->value,
                    'status' => $status->value,
                    'receipt_number' => $payment->receipt_number,
                ],
                'ip_address' => request()?->ip(),
            ]);

            return $payment->fresh();
        });
    }

    public function confirmPendingPayment(Payment $payment, int $actorId): Payment
    {
        return DB::transaction(function () use ($payment, $actorId) {
            /** @var Payment $locked */
            $locked = Payment::where('id', $payment->id)->lockForUpdate()->firstOrFail();

            if ($locked->status === PaymentStatus::PAID) {
                return $locked;
            }

            if ($locked->status !== PaymentStatus::PENDING) {
                throw new \RuntimeException('Only pending payments can be confirmed.');
            }

            User::where('id', $locked->user_id)->lockForUpdate()->firstOrFail();

            $locked->update([
                'status' => PaymentStatus::PAID,
                'paid_at' => now(),
                'receipt_number' => $locked->receipt_number ?: $this->generateReceiptNumber($locked),
            ]);

            if ($locked->payment_scope === PaymentScope::PAY_LATER) {
                $this->payLater->postRepayment($locked->fresh(), $actorId);
            }

            AuditLog::create([
                'user_id' => $actorId,
                'action' => 'payment_confirmed',
                'entity' => 'Payment',
                'entity_id' => $locked->id,
                'new_values' => [
                    'status' => PaymentStatus::PAID->value,
                    'receipt_number' => $locked->receipt_number,
                ],
                'ip_address' => request()?->ip(),
            ]);

            return $locked->fresh();
        });
    }

    public function createRazorpayIntent(
        int $userId,
        PaymentPurpose $purpose,
        int $expectedAmountPaise,
        string $gatewayOrderId,
        string $currency = 'INR',
        ?int $orderId = null,
        array $metadata = [],
        ?string $notes = null,
        int $ttlMinutes = 60,
    ): Payment {
        if ($expectedAmountPaise <= 0) {
            throw new \InvalidArgumentException('Payment intent amount must be positive.');
        }

        return Payment::create([
            'order_id' => $orderId,
            'user_id' => $userId,
            'payment_scope' => $purpose->scope(),
            'purpose' => $purpose,
            'gateway' => 'razorpay',
            'method' => PaymentMethod::ONLINE,
            'status' => PaymentStatus::PENDING,
            'amount' => PayLaterService::toRupees($expectedAmountPaise),
            'expected_amount_paise' => $expectedAmountPaise,
            'currency' => strtoupper($currency),
            'gateway_order_id' => $gatewayOrderId,
            'idempotency_key' => "rzp_order:{$gatewayOrderId}",
            'intent_metadata' => $metadata,
            'intent_expires_at' => now()->addMinutes($ttlMinutes),
            'reconciliation_status' => 'PENDING',
            'notes' => $notes,
        ]);
    }

    public function verifyAndCaptureRazorpayPayment(
        string $gatewayOrderId,
        string $gatewayPaymentId,
        ?string $gatewaySignature = null,
        ?int $expectedUserId = null,
        ?PaymentPurpose $expectedPurpose = null,
        ?int $orderId = null,
        ?array $gatewayPayload = null,
        bool $verifySignature = true,
        ?string $notes = null,
    ): Payment {
        if ($gatewayOrderId === '' || $gatewayPaymentId === '') {
            throw new \RuntimeException('Invalid Razorpay payment reference.');
        }

        if ($verifySignature && ! $this->razorpay->verifySignature($gatewayOrderId, $gatewayPaymentId, (string) $gatewaySignature)) {
            throw new \RuntimeException('Payment signature verification failed.');
        }

        $authoritative = $gatewayPayload ?? $this->razorpay->fetchPayment($gatewayPaymentId);

        if (($authoritative['status'] ?? '') !== 'captured') {
            throw new \RuntimeException('Payment has not been captured by Razorpay.');
        }

        if ((string) ($authoritative['order_id'] ?? '') !== $gatewayOrderId) {
            throw new \RuntimeException('Razorpay payment order ID mismatch.');
        }

        $capturedPaise = (int) ($authoritative['amount'] ?? 0);
        if ($capturedPaise <= 0) {
            throw new \RuntimeException('Invalid captured payment amount.');
        }

        $capturedCurrency = strtoupper((string) ($authoritative['currency'] ?? 'INR'));

        return DB::transaction(function () use (
            $gatewayOrderId,
            $gatewayPaymentId,
            $gatewaySignature,
            $expectedUserId,
            $expectedPurpose,
            $orderId,
            $authoritative,
            $capturedPaise,
            $capturedCurrency,
            $notes
        ) {
            /** @var Payment|null $intent */
            $intent = Payment::where('gateway', 'razorpay')
                ->where('gateway_order_id', $gatewayOrderId)
                ->lockForUpdate()
                ->first();

            if (! $intent) {
                throw new \RuntimeException('Payment intent not found. Please initiate payment again.');
            }

            if ($expectedUserId !== null && (int) $intent->user_id !== $expectedUserId) {
                throw new \RuntimeException('Unauthorized payment owner.');
            }

            $intentPurpose = $intent->purpose instanceof PaymentPurpose
                ? $intent->purpose
                : PaymentPurpose::tryFrom((string) $intent->purpose);

            if ($expectedPurpose !== null && $intentPurpose !== $expectedPurpose) {
                throw new \RuntimeException('Payment purpose mismatch.');
            }

            if ($intent->status === PaymentStatus::PENDING && $intent->intent_expires_at && $intent->intent_expires_at->isPast()) {
                $intent->update(['status' => PaymentStatus::FAILED]);
                throw new \RuntimeException('Payment intent has expired. Please initiate payment again.');
            }

            $existingByGatewayPayment = Payment::where('gateway', 'razorpay')
                ->where('gateway_payment_id', $gatewayPaymentId)
                ->lockForUpdate()
                ->first();

            if ($existingByGatewayPayment && $existingByGatewayPayment->id !== $intent->id) {
                throw new \RuntimeException('This Razorpay payment has already been used for another intent.');
            }

            if ($intent->gateway_payment_id && $intent->gateway_payment_id !== $gatewayPaymentId) {
                throw new \RuntimeException('This payment intent is already bound to a different Razorpay payment.');
            }

            $expectedPaise = $intent->expected_amount_paise ?? PayLaterService::toPaise($intent->amount);
            if ($capturedPaise !== $expectedPaise) {
                throw new \RuntimeException('Captured payment amount does not match expected amount.');
            }

            if ($capturedCurrency !== strtoupper((string) $intent->currency)) {
                throw new \RuntimeException('Payment currency mismatch.');
            }

            if ($orderId !== null && $intent->order_id !== null && (int) $intent->order_id !== $orderId) {
                throw new \RuntimeException('This payment is already linked to another order.');
            }

            if ($intent->status === PaymentStatus::PAID) {
                if ($orderId !== null && $intent->order_id === null) {
                    $intent->update([
                        'order_id' => $orderId,
                        'reconciliation_status' => 'RECONCILED',
                    ]);
                    $this->markOrderPaid($orderId, $intent->user_id);
                }

                return $intent->fresh();
            }

            if ($intent->status !== PaymentStatus::PENDING) {
                throw new \RuntimeException('Payment intent is no longer pending.');
            }

            /** @var User $user */
            $user = User::where('id', $intent->user_id)->lockForUpdate()->firstOrFail();

            $scope = $intentPurpose?->scope() ?? $intent->payment_scope ?? PaymentScope::ORDER;
            $reconciliationStatus = ($orderId !== null || ! in_array($intentPurpose, [PaymentPurpose::ORDER_CHECKOUT, PaymentPurpose::QUICK_ORDER], true))
                ? 'RECONCILED'
                : 'CAPTURED_PENDING_ORDER';

            $intent->update([
                'order_id' => $orderId ?? $intent->order_id,
                'payment_scope' => $scope,
                'gateway_payment_id' => $gatewayPaymentId,
                'gateway_signature' => $gatewaySignature ?? $intent->gateway_signature,
                'status' => PaymentStatus::PAID,
                'amount' => PayLaterService::toRupees($expectedPaise),
                'payload' => $authoritative,
                'notes' => $notes ?? $intent->notes,
                'paid_at' => $intent->paid_at ?: now(),
                'receipt_number' => $intent->receipt_number ?: $this->generateReceiptNumber($intent),
                'reconciliation_status' => $reconciliationStatus,
            ]);

            if ($intentPurpose === PaymentPurpose::PAY_LATER_REPAYMENT) {
                $this->payLater->postRepayment($intent->fresh());
            } elseif (in_array($intentPurpose, [PaymentPurpose::ORDER_CHECKOUT, PaymentPurpose::QUICK_ORDER], true)) {
                if ($orderId !== null) {
                    $this->markOrderPaid($orderId, $user->id);
                }
            } elseif ($intentPurpose === PaymentPurpose::LOYALTY_TOPUP) {
                $this->creditLoyaltyTopup($user, $intent->fresh(), $expectedPaise);
            } elseif ($intentPurpose === PaymentPurpose::MEMBERSHIP_PURCHASE) {
                $this->activateMembership($user, $intent->fresh());
            }

            return $intent->fresh();
        });
    }

    private function markOrderPaid(int $orderId, int $userId): void
    {
        $order = Order::where('id', $orderId)->lockForUpdate()->first();
        if ($order) {
            $order->update([
                'paid_amount' => $order->total_amount,
                'payment_status' => PaymentStatus::PAID,
            ]);
            if ($order->status === OrderStatus::DELIVERED) {
                $user = User::find($userId);
                if ($user) {
                    $this->lifetimeShopping->syncForUser($user);
                }
            }
        }
    }

    private function creditLoyaltyTopup(User $user, Payment $payment, int $expectedPaise): void
    {
        if (LoyaltyTransaction::where('gateway_payment_id', $payment->gateway_payment_id)->exists()) {
            return;
        }

        $config = Setting::getLoyaltyConfig();
        $amount = PayLaterService::toRupees($expectedPaise);
        $points = (int) round(($expectedPaise * (int) $config['points_per_rupee']) / 100);

        if ($points <= 0) {
            return;
        }

        $user->increment('loyalty_points', $points);

        LoyaltyTransaction::create([
            'user_id' => $user->id,
            'type' => 'TOPUP',
            'points' => $points,
            'amount' => $amount,
            'description' => "Direct wallet top-up of ₹{$amount}",
            'gateway_order_id' => $payment->gateway_order_id,
            'gateway_payment_id' => $payment->gateway_payment_id,
        ]);
    }

    private function activateMembership(User $user, Payment $payment): void
    {
        if ($user->hasActiveMembership() || LoyaltyTransaction::where('gateway_payment_id', $payment->gateway_payment_id)->exists()) {
            return;
        }

        $config = Setting::getLoyaltyConfig();
        $isFirstTime = $user->membership_paid_at === null;
        $pointsToCredit = $isFirstTime
            ? (int) $config['membership_bonus_points']
            : (int) round((float) $config['membership_fee'] * (int) $config['points_per_rupee']);

        $user->update([
            'is_member' => true,
            'membership_paid_at' => now(),
            'membership_expires_at' => now()->addMonth(),
            'loyalty_points' => $user->loyalty_points + $pointsToCredit,
        ]);

        LoyaltyTransaction::create([
            'user_id' => $user->id,
            'type' => 'MEMBERSHIP',
            'points' => $pointsToCredit,
            'amount' => $config['membership_fee'],
            'description' => $isFirstTime
                ? 'Monthly membership plan activation'
                : 'Monthly membership renewal',
            'gateway_order_id' => $payment->gateway_order_id,
            'gateway_payment_id' => $payment->gateway_payment_id,
        ]);
    }

    public function confirmRazorpayPayment(
        int $userId,
        float $amount,
        string $gatewayOrderId,
        string $gatewayPaymentId,
        ?string $gatewaySignature = null,
        ?int $orderId = null,
        ?array $payload = null,
        ?string $notes = null,
    ): Payment {
        $amountPaise = PayLaterService::toPaise($amount);
        if ($amountPaise <= 0) {
            throw new \InvalidArgumentException('Razorpay payment amount must be greater than zero.');
        }

        return DB::transaction(function () use (
            $userId,
            $amountPaise,
            $gatewayOrderId,
            $gatewayPaymentId,
            $gatewaySignature,
            $orderId,
            $payload,
            $notes
        ) {
            $user = User::where('id', $userId)->lockForUpdate()->firstOrFail();

            $existingByGatewayPayment = Payment::where('gateway', 'razorpay')
                ->where('gateway_payment_id', $gatewayPaymentId)
                ->lockForUpdate()
                ->first();

            if ($existingByGatewayPayment) {
                if ((int) $existingByGatewayPayment->user_id !== $userId) {
                    throw new \RuntimeException('This Razorpay payment belongs to a different user.');
                }
                if ($orderId && $existingByGatewayPayment->order_id && (int) $existingByGatewayPayment->order_id !== (int) $orderId) {
                    throw new \RuntimeException('This Razorpay payment has already been used for another order.');
                }
                if ($orderId && $existingByGatewayPayment->payment_scope === PaymentScope::PAY_LATER) {
                    throw new \RuntimeException('This Razorpay payment was already applied to Pay Later.');
                }
                if (! $orderId && $existingByGatewayPayment->order_id) {
                    throw new \RuntimeException('This Razorpay payment is already linked to an order.');
                }
                if ($existingByGatewayPayment->status === PaymentStatus::PAID) {
                    if (PayLaterService::toPaise($existingByGatewayPayment->amount) !== $amountPaise) {
                        throw new \RuntimeException('Razorpay payment amount mismatch.');
                    }

                    return $existingByGatewayPayment;
                }
            }

            $scope = $orderId ? PaymentScope::ORDER : PaymentScope::PAY_LATER;
            $payment = $existingByGatewayPayment;

            if (! $payment && $gatewayOrderId) {
                $payment = Payment::where('gateway', 'razorpay')
                    ->where('gateway_order_id', $gatewayOrderId)
                    ->where('user_id', $userId)
                    ->lockForUpdate()
                    ->first();
            }

            if ($payment && $payment->status === PaymentStatus::PAID) {
                return $payment;
            }

            if ($payment) {
                $payment->update([
                    'order_id' => $orderId ?? $payment->order_id,
                    'payment_scope' => $scope,
                    'gateway_payment_id' => $gatewayPaymentId,
                    'gateway_signature' => $gatewaySignature ?? $payment->gateway_signature,
                    'status' => PaymentStatus::PAID,
                    'amount' => PayLaterService::toRupees($amountPaise),
                    'payload' => $payload ?? $payment->payload,
                    'notes' => $notes ?? $payment->notes,
                    'paid_at' => $payment->paid_at ?: now(),
                    'receipt_number' => $payment->receipt_number ?: $this->generateReceiptNumber($payment),
                ]);
            } else {
                $payment = Payment::create([
                    'order_id' => $orderId,
                    'user_id' => $userId,
                    'payment_scope' => $scope,
                    'gateway' => 'razorpay',
                    'method' => PaymentMethod::ONLINE,
                    'status' => PaymentStatus::PAID,
                    'amount' => PayLaterService::toRupees($amountPaise),
                    'currency' => 'INR',
                    'gateway_order_id' => $gatewayOrderId,
                    'gateway_payment_id' => $gatewayPaymentId,
                    'gateway_signature' => $gatewaySignature,
                    'idempotency_key' => "rzp:{$gatewayPaymentId}",
                    'payload' => $payload,
                    'notes' => $notes,
                    'paid_at' => now(),
                ]);
                $payment->update(['receipt_number' => $this->generateReceiptNumber($payment)]);
            }

            if ($scope === PaymentScope::PAY_LATER) {
                $this->payLater->postRepayment($payment->fresh());
            } elseif ($orderId) {
                $order = Order::where('id', $orderId)->lockForUpdate()->first();
                if ($order) {
                    $order->update([
                        'paid_amount' => $order->total_amount,
                        'payment_status' => PaymentStatus::PAID,
                    ]);
                    if ($order->status === OrderStatus::DELIVERED) {
                        $this->lifetimeShopping->syncForUser($user);
                    }
                }
            }

            return $payment->fresh();
        });
    }

    public function reversePayment(Payment $payment, int $actorId, ?string $reason = null): Payment
    {
        return DB::transaction(function () use ($payment, $actorId, $reason) {
            /** @var Payment $locked */
            $locked = Payment::where('id', $payment->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== PaymentStatus::PAID) {
                throw new \RuntimeException('Only paid payments can be reversed.');
            }

            User::where('id', $locked->user_id)->lockForUpdate()->firstOrFail();

            if ($locked->payment_scope === PaymentScope::PAY_LATER) {
                $this->payLater->reverseRepayment($locked, $actorId, $reason);
            }

            $locked->update([
                'status' => PaymentStatus::FAILED,
                'notes' => trim(($locked->notes ? $locked->notes.' | ' : '').'Reversed: '.($reason ?: 'Admin reversal')),
            ]);

            AuditLog::create([
                'user_id' => $actorId,
                'action' => 'payment_reversed',
                'entity' => 'Payment',
                'entity_id' => $locked->id,
                'new_values' => ['reason' => $reason],
                'ip_address' => request()?->ip(),
            ]);

            return $locked->fresh();
        });
    }
}
