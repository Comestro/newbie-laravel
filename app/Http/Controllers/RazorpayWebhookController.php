<?php

namespace App\Http\Controllers;

use App\Enums\RefundStatus;
use App\Models\Refund;
use App\Models\User;
use App\Services\PaymentService;
use App\Services\RazorpayService;
use App\Services\RefundService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RazorpayWebhookController extends Controller
{
    public function __construct(
        private RazorpayService $razorpay,
        private PaymentService $paymentService,
        private RefundService $refundService,
    ) {
    }

    public function handle(Request $request): JsonResponse
    {
        $rawBody = $request->getContent();
        $signature = (string) $request->header('X-Razorpay-Signature', '');

        if (!$this->razorpay->verifyWebhookSignature($rawBody, $signature)) {
            return response()->json(['message' => 'Invalid webhook signature.'], 401);
        }

        $payload = json_decode($rawBody, true);
        if (!is_array($payload)) {
            return response()->json(['message' => 'Invalid JSON payload.'], 400);
        }

        $event = (string) ($payload['event'] ?? '');

        if (in_array($event, ['payment.captured', 'order.paid'], true)) {
            $paymentEntity = $payload['payload']['payment']['entity'] ?? null;
            if (is_array($paymentEntity) && ($paymentEntity['status'] ?? '') === 'captured') {
                $notes = $paymentEntity['notes'] ?? [];
                $purpose = (string) ($notes['purpose'] ?? 'pay_later_repayment');
                $userId = isset($notes['user_id']) ? (int) $notes['user_id'] : null;

                // Keep loyalty/membership separate from merchandise/Pay Later payments
                if ($userId && in_array($purpose, ['pay_later_repayment', 'order_checkout', 'quick_order'], true)) {
                    $user = User::find($userId);
                    if ($user) {
                        $amount = round(((int) ($paymentEntity['amount'] ?? 0)) / 100, 2);
                        if ($amount > 0) {
                            $this->paymentService->confirmRazorpayPayment(
                                userId: $user->id,
                                amount: $amount,
                                gatewayOrderId: (string) ($paymentEntity['order_id'] ?? ''),
                                gatewayPaymentId: (string) ($paymentEntity['id'] ?? ''),
                                orderId: isset($notes['order_id']) ? (int) $notes['order_id'] : null,
                                payload: $paymentEntity,
                                notes: "Captured via Razorpay webhook ({$event})",
                            );
                        }
                    }
                }
            }
        } elseif ($event === 'refund.processed') {
            $refundEntity = $payload['payload']['refund']['entity'] ?? null;
            $gatewayRefundId = is_array($refundEntity) ? ($refundEntity['id'] ?? null) : null;
            if ($gatewayRefundId) {
                $refund = Refund::where('gateway_refund_id', $gatewayRefundId)
                    ->where('status', RefundStatus::PENDING->value)
                    ->first();
                if ($refund) {
                    $this->refundService->completePendingRefund($refund, $refund->processed_by ?? $refund->user_id);
                }
            }
        }

        return response()->json(['status' => 'ok']);
    }
}
