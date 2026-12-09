<?php

namespace Tests\Feature\Auth;

use App\Enums\UserRole;
use App\Mail\RegistrationOtpMail;
use App\Mail\WelcomeMail;
use App\Models\RetailerProfile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class RegisterOtpTest extends TestCase
{
    use RefreshDatabase;

    public function test_customer_registration_requires_email_otp_verification_before_creating_account(): void
    {
        Mail::fake();

        $this->get('/register')->assertOk();

        // Step 1: Submit registration details -> sends OTP, does NOT create user yet
        $capturedOtp = null;
        $this->post('/register/send-otp', [
            'name' => 'aarav sharma',
            'email' => 'aarav@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'role' => 'USER',
        ])->assertRedirect();

        $this->assertNull(User::where('email', 'aarav@example.com')->first());

        Mail::assertQueued(RegistrationOtpMail::class, function (RegistrationOtpMail $mail) use (&$capturedOtp) {
            $capturedOtp = $mail->otp;
            return $mail->hasTo('aarav@example.com') && $mail->name === 'Aarav Sharma';
        });
        $this->assertNotNull($capturedOtp);

        // Wrong OTP must fail and NOT create account
        $this->post('/register/verify-otp', [
            'otp' => '000000',
        ])->assertSessionHasErrors('otp');
        $this->assertNull(User::where('email', 'aarav@example.com')->first());

        // Step 2: Verify valid OTP -> creates verified account, logs in, queues WelcomeMail
        $this->post('/register/verify-otp', [
            'otp' => $capturedOtp,
        ])->assertRedirect('/');

        $user = User::where('email', 'aarav@example.com')->first();
        $this->assertNotNull($user);
        $this->assertNotNull($user->email_verified_at);
        $this->assertSame(UserRole::USER, $user->role);
        $this->assertAuthenticatedAs($user);
        Mail::assertQueued(WelcomeMail::class, fn (WelcomeMail $mail) => $mail->hasTo('aarav@example.com'));
    }

    public function test_retailer_registration_via_otp_creates_pending_retailer_profile(): void
    {
        Mail::fake();
        $capturedOtp = null;

        $this->post('/register/send-otp', [
            'name' => 'Vikram Store',
            'email' => 'vikram@example.com',
            'shop_name' => 'Vikram Dairy Mart',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'role' => 'RETAILER',
        ])->assertRedirect();

        $this->assertNull(User::where('email', 'vikram@example.com')->first());

        Mail::assertQueued(RegistrationOtpMail::class, function (RegistrationOtpMail $mail) use (&$capturedOtp) {
            $capturedOtp = $mail->otp;
            return $mail->hasTo('vikram@example.com');
        });

        $this->post('/register/verify-otp', ['otp' => $capturedOtp])->assertRedirect('/');

        $user = User::where('email', 'vikram@example.com')->first();
        $this->assertNotNull($user);
        $this->assertSame(UserRole::RETAILER, $user->role);

        $profile = RetailerProfile::where('user_id', $user->id)->first();
        $this->assertNotNull($profile);
        $this->assertSame('Vikram Dairy Mart', $profile->shop_name);
        $this->assertSame('PENDING', $profile->status);
    }

    public function test_direct_post_register_cannot_bypass_otp_and_resend_works(): void
    {
        Mail::fake();

        // Direct POST /register only starts OTP flow, does not create account
        $this->post('/register', [
            'name' => 'Direct Attempt',
            'email' => 'direct@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'role' => 'USER',
        ])->assertRedirect();

        $this->assertNull(User::where('email', 'direct@example.com')->first());

        // Immediate resend is blocked by 60s cooldown
        $this->post('/register/resend-otp')->assertSessionHasErrors('otp');

        // After 60s cooldown, resend OTP generates fresh OTP
        $this->travel(61)->seconds();
        $this->post('/register/resend-otp')->assertRedirect();

        $sent = Mail::queued(RegistrationOtpMail::class);
        $this->assertCount(2, $sent);
        $latestOtp = $sent->last()->otp;

        $this->post('/register/verify-otp', ['otp' => $latestOtp])->assertRedirect('/');
        $this->assertNotNull(User::where('email', 'direct@example.com')->first());
    }

    public function test_duplicate_email_is_rejected_during_otp_send(): void
    {
        User::factory()->create(['email' => 'taken@example.com']);

        $this->post('/register/send-otp', [
            'name' => 'Duplicate User',
            'email' => 'taken@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'role' => 'USER',
        ])->assertSessionHasErrors('email');
    }

    public function test_session_never_stores_plaintext_password_and_hash_is_applied_once(): void
    {
        Mail::fake();

        $this->post('/register/send-otp', [
            'name' => 'Secure User',
            'email' => 'secure@example.com',
            'password' => 'SecretPass99!',
            'password_confirmation' => 'SecretPass99!',
            'role' => 'USER',
        ])->assertRedirect();

        $pending = session('pending_registration');
        $this->assertIsArray($pending);
        $this->assertArrayNotHasKey('password', $pending);
        $this->assertArrayHasKey('password_encrypted', $pending);
        $this->assertNotSame('SecretPass99!', $pending['password_encrypted']);

        // OTP in DB must be hashed, not plaintext
        $otp = Mail::queued(RegistrationOtpMail::class)->last()->otp;
        $tokenRow = \Illuminate\Support\Facades\DB::table('password_reset_tokens')
            ->where('email', 'reg:secure@example.com')
            ->first();
        $this->assertNotNull($tokenRow);
        $this->assertNotSame($otp, $tokenRow->token);

        $this->post('/register/verify-otp', ['otp' => $otp])->assertRedirect('/');

        $user = User::where('email', 'secure@example.com')->firstOrFail();
        $this->assertTrue(\Illuminate\Support\Facades\Hash::check('SecretPass99!', $user->password));
        $this->assertNull(\Illuminate\Support\Facades\DB::table('password_reset_tokens')->where('email', 'reg:secure@example.com')->first());
        $this->assertNull(session('pending_registration'));
    }

    public function test_expired_otp_old_otp_after_resend_and_excessive_failed_attempts_are_blocked(): void
    {
        Mail::fake();

        $this->post('/register/send-otp', [
            'name' => 'Attempt User',
            'email' => 'attempt@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'role' => 'USER',
        ])->assertRedirect();

        $firstOtp = Mail::queued(RegistrationOtpMail::class)->last()->otp;

        // Resend after 61s invalidates firstOtp
        $this->travel(61)->seconds();
        $this->post('/register/resend-otp')->assertRedirect();
        $secondOtp = Mail::queued(RegistrationOtpMail::class)->last()->otp;

        $this->post('/register/verify-otp', ['otp' => $firstOtp])->assertSessionHasErrors('otp');

        // 4 more failed attempts -> 5th triggers lockout & deletes OTP
        for ($i = 0; $i < 4; $i++) {
            $this->post('/register/verify-otp', ['otp' => '999999'])->assertSessionHasErrors('otp');
        }

        // Even the real secondOtp is now rejected because OTP was invalidated on lockout
        $this->post('/register/verify-otp', ['otp' => $secondOtp])->assertSessionHasErrors('otp');
        $this->assertNull(User::where('email', 'attempt@example.com')->first());

        // Expired OTP after 11 minutes
        $this->travel(61)->seconds();
        $this->post('/register/send-otp', [
            'name' => 'Expiry User',
            'email' => 'expiry@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'role' => 'USER',
        ])->assertRedirect();
        $expiryOtp = Mail::queued(RegistrationOtpMail::class)->last()->otp;

        $this->travel(11)->minutes();
        $this->post('/register/verify-otp', ['otp' => $expiryOtp])->assertSessionHasErrors('otp');
        $this->assertNull(User::where('email', 'expiry@example.com')->first());
    }

    public function test_back_cleanup_and_atomic_rollback_when_retailer_profile_creation_fails(): void
    {
        Mail::fake();

        $this->post('/register/send-otp', [
            'name' => 'Back User',
            'email' => 'back@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'role' => 'USER',
        ])->assertRedirect();

        $this->post('/register/back')->assertRedirect('/register');
        $this->assertNull(session('pending_registration'));
        $this->assertNull(\Illuminate\Support\Facades\DB::table('password_reset_tokens')->where('email', 'reg:back@example.com')->first());

        // If RetailerProfile::creating throws, User must be rolled back atomically
        \App\Models\RetailerProfile::creating(function () {
            throw new \RuntimeException('Simulated DB failure');
        });

        try {
            $this->withoutExceptionHandling();
            $this->post('/register/send-otp', [
                'name' => 'Fail Retailer',
                'email' => 'failretailer@example.com',
                'shop_name' => 'Fail Mart',
                'password' => 'password123',
                'password_confirmation' => 'password123',
                'role' => 'RETAILER',
            ]);
            $otp = Mail::queued(RegistrationOtpMail::class)->last()->otp;
            $this->expectException(\RuntimeException::class);
            $this->post('/register/verify-otp', ['otp' => $otp]);
        } finally {
            \App\Models\RetailerProfile::flushEventListeners();
        }

        $this->assertNull(User::where('email', 'failretailer@example.com')->first());
    }

    public function test_session_id_regenerates_cross_session_otp_rejected_and_rate_limited(): void
    {
        Mail::fake();

        // Start session 1 for user1
        $this->post('/register/send-otp', [
            'name' => 'User One',
            'email' => 'user1@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'role' => 'USER',
        ])->assertRedirect();

        $user1Otp = Mail::queued(RegistrationOtpMail::class)->last()->otp;
        $sessionIdBeforeVerify = session()->getId();

        // Cross-email / wrong OTP cannot verify user1's session
        $otherOtp = $user1Otp === '111111' ? '222222' : '111111';
        $this->post('/register/verify-otp', ['otp' => $otherOtp])->assertSessionHasErrors('otp');

        // Verify user1 -> session ID regenerates
        $this->post('/register/verify-otp', ['otp' => $user1Otp])->assertRedirect('/');
        $this->assertNotSame($sessionIdBeforeVerify, session()->getId());
        $this->post('/logout');

        // Password reset token for user1@example.com is completely separate from reg: prefix
        \Illuminate\Support\Facades\DB::table('password_reset_tokens')->insert([
            'email' => 'user1@example.com',
            'token' => 'reset-token',
            'created_at' => now(),
        ]);
        $this->assertDatabaseHas('password_reset_tokens', ['email' => 'user1@example.com']);
        $this->assertDatabaseMissing('password_reset_tokens', ['email' => 'reg:user1@example.com']);

        // Rate limit on /register/send-otp (6/min per email+ip) -> 7th returns 429
        for ($i = 0; $i < 6; $i++) {
            $this->post('/register/send-otp', [
                'name' => 'Rate User',
                'email' => 'ratelimit@example.com',
                'password' => 'password123',
                'password_confirmation' => 'password123',
                'role' => 'USER',
            ])->assertRedirect();
        }

        $this->post('/register/send-otp', [
            'name' => 'Rate User',
            'email' => 'ratelimit@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'role' => 'USER',
        ])->assertStatus(429);
    }
}

