<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class PayLaterNotification extends Notification
{
    use Queueable;

    public function __construct(
        private string $event,
        private string $title,
        private string $message,
        private ?float $amount = null,
        private ?float $balanceAfter = null,
        private ?string $url = null,
    ) {
    }

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        return [
            'event' => $this->event,
            'title' => $this->title,
            'message' => $this->message,
            'amount' => $this->amount,
            'balance_after' => $this->balanceAfter,
            'url' => $this->url ?? '/pay-later',
        ];
    }
}
