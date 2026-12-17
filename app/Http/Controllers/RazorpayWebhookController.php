<?php

namespace App\Http\Controllers;

use App\Enums\RefundStatus;
use App\Models\Refund;
use App\Services\PaymentService;
use App\Services\RazorpayService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RazorpayWebhookController extends Controller
{
    public function __construct(
        private RazorpayService $razorpay,
        private PaymentService $paymentService,
    ) {}

    public function handle(Request $request): JsonResponse
    {
        $rawBody = $request->getContent();
        $signature = (string) $request->header('X-Razorpay-Signature', '');

        if (! $this->razorpay->verifyWebhookSignature($rawBody, $signature)) {
            return response()->json(['message' => 'Invalid webhook signature.'], 401);
        }

        $payload = json_decode($rawBody, true);
        if (! is_array($payload)) {
            return response()->json(['message' => 'Invalid JSON payload.'], 400);
        }

        $event = (string) ($payload['event'] ?? '');

        if (in_array($event, ['payment.captured', 'order.paid'], true)) {
            $paymentEntity = $payload['payload']['payment']['entity'] ?? null;
            if (is_array($paymentEntity) && ($paymentEntity['status'] ?? '') === 'captured') {
                $gatewayOrderId = (string) ($paymentEntity['order_id'] ?? '');
                $gatewayPaymentId = (string) ($paymentEntity['id'] ?? '');

                if ($gatewayOrderId !== '' && $gatewayPaymentId !== '') {
                    try {
                        $this->paymentService->verifyAndCaptureRazorpayPayment(
                            gatewayOrderId: $gatewayOrderId,
                            gatewayPaymentId: $gatewayPaymentId,
                            gatewayPayload: $paymentEntity,
                            verifySignature: false,
                            notes: "Captured via Razorpay webhook ({$event})",
                        );
                    } catch (\RuntimeException) {
                        // Ignore unknown/invalid webhook intents while returning 200 so Razorpay does not infinitely retry malformed events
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
                    $refund->update([
                        'status' => RefundStatus::COMPLETED,
                        'refunded_at' => now(),
                    ]);
                }
            }
        }

        return response()->json(['status' => 'ok']);
    }
}
