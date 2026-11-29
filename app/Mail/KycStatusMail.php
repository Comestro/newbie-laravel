<?php

namespace App\Mail;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class KycStatusMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public int $tries = 3;

    public function __construct(
        public User $user,
        public string $status,
        public ?string $shopName = null,
        public ?string $rejectionReason = null
    ) {}

    public function envelope(): Envelope
    {
        $isApproved = $this->status === 'VERIFIED';

        return new Envelope(
            subject: $isApproved
                ? 'KYC Approved — Your Retailer Account is Verified!'
                : 'KYC Application Update — Action Required',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.kyc-status',
            with: [
                'user' => $this->user,
                'isApproved' => $this->status === 'VERIFIED',
                'shopName' => $this->shopName,
                'rejectionReason' => $this->rejectionReason,
            ],
        );
    }
}

