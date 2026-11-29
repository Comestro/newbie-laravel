<?php

namespace App\Mail;

use App\Models\RetailerProfile;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class KycSubmittedAdminMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public int $tries = 3;

    public function __construct(
        public User $applicant,
        public RetailerProfile $profile
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'New KYC Submission: ' . $this->profile->shop_name,
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.kyc-submitted-admin',
            with: [
                'applicant' => $this->applicant,
                'profile' => $this->profile,
            ],
        );
    }
}

