<?php

namespace App\Mail;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class StaffWelcomeMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public int $tries = 3;

    /**
     * @param  array<int, string>  $moduleLabels
     */
    public function __construct(
        public User $staff,
        public array $moduleLabels = []
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Your Staff Account is Ready - ' . config('app.name', 'Newbie Service'),
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.staff-welcome',
            with: [
                'staff' => $this->staff,
                'moduleLabels' => $this->moduleLabels,
            ],
        );
    }
}

