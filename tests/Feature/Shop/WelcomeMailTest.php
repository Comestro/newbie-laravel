<?php

namespace Tests\Feature\Shop;

use App\Mail\WelcomeMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class WelcomeMailTest extends TestCase
{
    use RefreshDatabase;

    public function test_welcome_email_is_queued_on_customer_and_retailer_registration(): void
    {
        Mail::fake();

        // 1. Customer registration via OTP
        $this->post('/register/send-otp', [
            'name' => 'Aarav Sharma',
            'email' => 'aarav@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'role' => 'USER',
        ])->assertRedirect();

        $customerOtp = Mail::queued(\App\Mail\RegistrationOtpMail::class)->last()->otp;
        $this->post('/register/verify-otp', ['otp' => $customerOtp])->assertRedirect();

        Mail::assertQueued(WelcomeMail::class, fn ($mail) => $mail->hasTo('aarav@example.com') && !$mail->user->isRetailer());

        $this->post('/logout');

        // 2. Retailer registration via OTP
        $this->post('/register/send-otp', [
            'name' => 'Vikram Store',
            'email' => 'vikram@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'role' => 'RETAILER',
            'shop_name' => 'Vikram Dairy Mart',
        ])->assertRedirect();

        $retailerOtp = Mail::queued(\App\Mail\RegistrationOtpMail::class)->last()->otp;
        $this->post('/register/verify-otp', ['otp' => $retailerOtp])->assertRedirect();

        Mail::assertQueued(WelcomeMail::class, fn ($mail) => $mail->hasTo('vikram@example.com') && !$mail->user->isRetailer());
    }

    public function test_welcome_mail_renders_customer_and_retailer_content(): void
    {
        $customer = User::factory()->create(['name' => 'Neha Verma']);
        $mailable = new WelcomeMail($customer);
        $mailable->assertSeeInHtml('Welcome, Neha Verma!');
        $mailable->assertSeeInHtml('Start Shopping');

        $retailer = User::factory()->create([
            'name' => 'Rohan Traders',
            'role' => \App\Enums\UserRole::RETAILER,
        ]);
        $retailerMail = new WelcomeMail($retailer);
        $retailerMail->assertSeeInHtml('Welcome, Rohan Traders!');
        $retailerMail->assertSeeInHtml('Complete KYC Verification');
    }
}
