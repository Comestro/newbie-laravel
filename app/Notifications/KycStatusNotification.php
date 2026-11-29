<?php

namespace App\Notifications;

use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Notifications\Messages\BroadcastMessage;
use Illuminate\Notifications\Notification;

class KycStatusNotification extends Notification implements ShouldBroadcastNow
{
    public function __construct(
        public readonly string $status,
        public readonly ?string $shopName = null,
        public readonly ?string $rejectionReason = null
    ) {}

    public function via(object $notifiable): array
    {
        return ['database', 'broadcast'];
    }

    public function toArray(object $notifiable): array
    {
        $isApproved = $this->status === 'VERIFIED';
        $shopLabel = $this->shopName ? " for {$this->shopName}" : '';

        return [
            'type' => $isApproved ? 'kyc_approved' : 'kyc_rejected',
            'title' => $isApproved ? 'KYC Approved!' : 'KYC Application Rejected',
            'message' => $isApproved
                ? "Your KYC verification{$shopLabel} has been approved. You can now place bulk orders."
                : "Your KYC verification{$shopLabel} was rejected." . ($this->rejectionReason ? " Reason: {$this->rejectionReason}" : ''),
            'status' => $this->status,
            'shop_name' => $this->shopName,
            'url' => $isApproved ? '/retailer/dashboard' : '/retailer/kyc',
        ];
    }

    public function toBroadcast(object $notifiable): BroadcastMessage
    {
        return new BroadcastMessage($this->toArray($notifiable));
    }
}

