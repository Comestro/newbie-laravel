<?php

namespace Tests\Feature\Auth;

use App\Mail\PasswordResetOtpMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class ForgotPasswordOtpTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_reset_password_using_email_otp_flow(): void
    {
        Mail::fake();

        $user = User::factory()->create([
            'email' => 'customer@example.com',
            'password' => 'old-password-123',
        ]);

        // Step 1: Open forgot password page
        $this->get('/forgot-password')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Auth/ForgotPassword')
                ->where('initialStep', 'email')
            );

        // Step 2: Send OTP
        $this->post('/forgot-password/send-otp', [
            'email' => 'customer@example.com',
        ])->assertRedirect();

        $capturedOtp = null;
        Mail::assertQueued(PasswordResetOtpMail::class, function (PasswordResetOtpMail $mail) use ($user, &$capturedOtp) {
            $capturedOtp = $mail->otp;
            $html = $mail->render();
            $this->assertStringContainsString($capturedOtp, $html);

            return $mail->hasTo($user->email) && strlen($capturedOtp) === 6;
        });

        $this->assertNotNull($capturedOtp);

        // Step 3: Invalid OTP fails
        $this->post('/forgot-password/verify-otp', [
            'email' => 'customer@example.com',
            'otp' => $capturedOtp === '000000' ? '111111' : '000000',
        ])->assertSessionHasErrors('otp');

        // Step 4: Valid OTP succeeds
        $this->post('/forgot-password/verify-otp', [
            'email' => 'customer@example.com',
            'otp' => $capturedOtp,
        ])->assertRedirect()->assertSessionHasNoErrors();

        // Step 5: Reset password
        $this->post('/forgot-password/reset', [
            'email' => 'customer@example.com',
            'password' => 'new-secure-password',
            'password_confirmation' => 'new-secure-password',
        ])->assertRedirect(route('login'));

        $this->assertTrue(Hash::check('new-secure-password', $user->fresh()->password));
    }

    public function test_cannot_reset_password_without_verifying_otp(): void
    {
        Mail::fake();

        User::factory()->create([
            'email' => 'unverified@example.com',
            'password' => 'old-password-123',
        ]);

        $this->post('/forgot-password/send-otp', [
            'email' => 'unverified@example.com',
        ])->assertRedirect();

        $this->post('/forgot-password/reset', [
            'email' => 'unverified@example.com',
            'password' => 'new-secure-password',
            'password_confirmation' => 'new-secure-password',
        ])->assertSessionHasErrors('email');
    }

    public function test_send_otp_does_not_enumerate_non_existing_emails(): void
    {
        Mail::fake();

        $this->post('/forgot-password/send-otp', [
            'email' => 'missing@example.com',
        ])->assertRedirect()->assertSessionHasNoErrors();

        Mail::assertNothingQueued();
    }

    public function test_expired_otp_is_rejected_and_deleted(): void
    {
        Mail::fake();

        $user = User::factory()->create([
            'email' => 'expired@example.com',
            'password' => 'old-password-123',
        ]);

        $this->post('/forgot-password/send-otp', [
            'email' => 'expired@example.com',
        ])->assertRedirect();

        $capturedOtp = null;
        Mail::assertQueued(PasswordResetOtpMail::class, function (PasswordResetOtpMail $mail) use (&$capturedOtp) {
            $capturedOtp = $mail->otp;

            return true;
        });

        // Travel 11 minutes forward (past 10-minute OTP expiry)
        $this->travel(11)->minutes();

        $this->post('/forgot-password/verify-otp', [
            'email' => 'expired@example.com',
            'otp' => $capturedOtp,
        ])->assertSessionHasErrors('otp');

        $this->assertDatabaseMissing('password_reset_tokens', [
            'email' => $user->email,
        ]);
    }

    public function test_send_otp_is_rate_limited(): void
    {
        Mail::fake();

        User::factory()->create([
            'email' => 'ratelimit-send@example.com',
        ]);

        // send-otp allows 6 requests per minute
        for ($i = 0; $i < 6; $i++) {
            $this->post('/forgot-password/send-otp', [
                'email' => 'ratelimit-send@example.com',
            ])->assertRedirect();
        }

        $this->post('/forgot-password/send-otp', [
            'email' => 'ratelimit-send@example.com',
        ])->assertStatus(429);
    }

    public function test_verify_otp_is_rate_limited(): void
    {
        Mail::fake();

        User::factory()->create([
            'email' => 'ratelimit-verify@example.com',
        ]);

        $this->post('/forgot-password/send-otp', [
            'email' => 'ratelimit-verify@example.com',
        ])->assertRedirect();

        // verify-otp allows 10 requests per minute
        for ($i = 0; $i < 10; $i++) {
            $this->post('/forgot-password/verify-otp', [
                'email' => 'ratelimit-verify@example.com',
                'otp' => '000000',
            ])->assertSessionHasErrors('otp');
        }

        $this->post('/forgot-password/verify-otp', [
            'email' => 'ratelimit-verify@example.com',
            'otp' => '000000',
        ])->assertStatus(429);
    }
}
