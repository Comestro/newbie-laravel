<?php

namespace App\Notifications;

use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Notifications\Messages\BroadcastMessage;
use Illuminate\Notifications\Notification;

class AccountLedgerNotification extends Notification implements ShouldBroadcastNow
{
    public function __construct(
        public readonly string $event,
        public readonly string $title,
        public readonly string $message,
        public readonly float $amount,
        public readonly ?float $balanceAfter = null,
        public readonly string $url = '/my-khata',
    ) {
    }

    public function via(object $notifiable): array
    {
        return ['database', 'broadcast'];
    }

    public function toArray(object $notifiable): array
    {
        return [
            'type' => "ledger_{$this->event}",
            'title' => $this->title,
            'message' => $this->message,
            'amount' => round($this->amount, 2),
            'balance_after' => $this->balanceAfter !== null ? round($this->balanceAfter, 2) : null,
            'url' => $this->url,
        ];
    }

    public function toBroadcast(object $notifiable): BroadcastMessage
    {
        return new BroadcastMessage($this->toArray($notifiable));
    }
}
