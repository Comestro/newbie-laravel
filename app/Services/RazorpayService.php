<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;

class RazorpayService
{
    public function key(): ?string
    {
        return config('services.razorpay.key');
    }

    public function secret(): ?string
    {
        return config('services.razorpay.secret');
    }

    public function webhookSecret(): ?string
    {
        return config('services.razorpay.webhook_secret');
    }

    /**
     * @return array{order_id: string, amount: int, currency: string, key: string}
     */
    public function createOrder(float $amountInRupees, string $receipt, array $notes = []): array
    {
        $amountInPaise = PayLaterService::toPaise($amountInRupees);
        if ($amountInPaise <= 0) {
            throw new \RuntimeException('Razorpay order amount must be greater than zero.');
        }

        $key = $this->key();
        $secret = $this->secret();

        $payload = [
            'amount' => $amountInPaise,
            'currency' => 'INR',
            'receipt' => $receipt,
        ];
        if (! empty($notes)) {
            $payload['notes'] = $notes;
        }

        $response = Http::withBasicAuth((string) $key, (string) $secret)
            ->post('https://api.razorpay.com/v1/orders', $payload);

        if ($response->failed()) {
            throw new \RuntimeException(
                $response->json('error.description') ?? 'Unable to initiate Razorpay payment.'
            );
        }

        return [
            'order_id' => (string) $response->json('id'),
            'amount' => (int) $response->json('amount', $amountInPaise),
            'currency' => (string) $response->json('currency', 'INR'),
            'key' => (string) $key,
        ];
    }

    public function verifySignature(string $orderId, string $paymentId, string $signature): bool
    {
        $secret = (string) $this->secret();
        if ($orderId === '' || $paymentId === '' || $signature === '' || $secret === '') {
            return false;
        }

        $expected = hash_hmac('sha256', $orderId.'|'.$paymentId, $secret);

        return hash_equals($expected, $signature);
    }

    public function verifyWebhookSignature(string $rawBody, string $signature): bool
    {
        $webhookSecret = (string) $this->webhookSecret();
        if ($rawBody === '' || $signature === '' || $webhookSecret === '') {
            return false;
        }

        $expected = hash_hmac('sha256', $rawBody, $webhookSecret);

        return hash_equals($expected, $signature);
    }

    public function fetchPayment(string $gatewayPaymentId): array
    {
        if ($gatewayPaymentId === '') {
            throw new \RuntimeException('Missing Razorpay payment ID.');
        }

        $response = Http::withBasicAuth((string) $this->key(), (string) $this->secret())
            ->get("https://api.razorpay.com/v1/payments/{$gatewayPaymentId}");

        if ($response->failed()) {
            throw new \RuntimeException(
                $response->json('error.description') ?? 'Unable to verify payment status with Razorpay.'
            );
        }

        return $response->json() ?? [];
    }

    public function createRefund(string $gatewayPaymentId, float $amountInRupees, array $notes = []): array
    {
        $amountInPaise = PayLaterService::toPaise($amountInRupees);
        if ($amountInPaise <= 0) {
            throw new \RuntimeException('Refund amount must be greater than zero.');
        }

        $response = Http::withBasicAuth((string) $this->key(), (string) $this->secret())
            ->post("https://api.razorpay.com/v1/payments/{$gatewayPaymentId}/refund", [
                'amount' => $amountInPaise,
                'notes' => $notes,
            ]);

        if ($response->failed()) {
            throw new \RuntimeException(
                $response->json('error.description') ?? 'Unable to process Razorpay refund.'
            );
        }

        return $response->json() ?? [];
    }
}
