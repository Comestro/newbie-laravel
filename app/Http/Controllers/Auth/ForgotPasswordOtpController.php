<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Mail\PasswordResetOtpMail;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ForgotPasswordOtpController extends Controller
{
    private const OTP_EXPIRY_MINUTES = 10;

    private const MAX_VERIFY_ATTEMPTS = 5;

    public function show(): Response
    {
        $email = strtolower(trim((string) session('password_reset_email', '')));
        $step = (string) session('password_reset_step', 'email');

        if ($step !== 'email') {
            $record = $email !== ''
                ? DB::table('password_reset_tokens')->where('email', $email)->first()
                : null;

            if (! $record || $this->isExpired($record->created_at)) {
                if ($record) {
                    DB::table('password_reset_tokens')->where('email', $email)->delete();
                }
                $step = 'email';
                session()->forget(['password_reset_email', 'password_reset_step', 'password_reset_verified_email']);
            }
        }

        return Inertia::render('Auth/ForgotPassword', [
            'initialStep' => $step,
            'initialEmail' => $email,
        ]);
    }

    public function sendOtp(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'email' => 'required|email',
        ]);

        $email = strtolower(trim($validated['email']));
        $user = User::where('email', $email)->first();

        if ($user) {
            $otp = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

            DB::table('password_reset_tokens')->updateOrInsert(
                ['email' => $email],
                [
                    'token' => Hash::make($otp),
                    'created_at' => now(),
                ]
            );

            try {
                Mail::to($user->email)->queue(new PasswordResetOtpMail($user, $otp));
            } catch (\Throwable $e) {
                Log::warning('Failed to queue password reset OTP email', [
                    'user_id' => $user->id,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        RateLimiter::clear($this->attemptKey($email));

        session([
            'password_reset_email' => $email,
            'password_reset_step' => 'otp',
        ]);
        session()->forget('password_reset_verified_email');

        return back()->with('success', 'If an account exists for that email, a 6-digit OTP has been sent.');
    }

    public function verifyOtp(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'email' => 'required|email',
            'otp' => 'required|digits:6',
        ]);

        $email = strtolower(trim($validated['email']));
        $attemptKey = $this->attemptKey($email);

        if (RateLimiter::tooManyAttempts($attemptKey, self::MAX_VERIFY_ATTEMPTS)) {
            DB::table('password_reset_tokens')->where('email', $email)->delete();
            session()->forget(['password_reset_email', 'password_reset_step', 'password_reset_verified_email']);
            throw ValidationException::withMessages([
                'otp' => ['Too many invalid OTP attempts. Please request a new OTP.'],
            ]);
        }

        $record = DB::table('password_reset_tokens')->where('email', $email)->first();

        if (! $record || $this->isExpired($record->created_at)) {
            if ($record) {
                DB::table('password_reset_tokens')->where('email', $email)->delete();
            }
            throw ValidationException::withMessages([
                'otp' => ['OTP has expired. Please request a new one.'],
            ]);
        }

        if (! Hash::check($validated['otp'], $record->token)) {
            RateLimiter::hit($attemptKey, self::OTP_EXPIRY_MINUTES * 60);
            $remaining = max(0, self::MAX_VERIFY_ATTEMPTS - RateLimiter::attempts($attemptKey));

            if ($remaining <= 0) {
                DB::table('password_reset_tokens')->where('email', $email)->delete();
                session()->forget(['password_reset_email', 'password_reset_step', 'password_reset_verified_email']);
                throw ValidationException::withMessages([
                    'otp' => ['Too many invalid OTP attempts. Please request a new OTP.'],
                ]);
            }

            throw ValidationException::withMessages([
                'otp' => ["Invalid OTP. {$remaining} attempts remaining."],
            ]);
        }

        RateLimiter::clear($attemptKey);

        session([
            'password_reset_email' => $email,
            'password_reset_step' => 'reset',
            'password_reset_verified_email' => $email,
        ]);

        return back()->with('success', 'OTP verified! Please enter your new password.');
    }

    public function resetPassword(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'email' => 'required|email',
            'password' => 'required|string|min:8|confirmed',
        ]);

        $email = strtolower(trim($validated['email']));
        $record = DB::table('password_reset_tokens')->where('email', $email)->first();

        if (
            ! $record ||
            $this->isExpired($record->created_at) ||
            session('password_reset_verified_email') !== $email
        ) {
            throw ValidationException::withMessages([
                'email' => ['OTP verification required before resetting password.'],
            ]);
        }

        $user = User::where('email', $email)->firstOrFail();
        $user->forceFill([
            'password' => $validated['password'],
            'remember_token' => Str::random(60),
        ])->save();

        DB::table('password_reset_tokens')->where('email', $email)->delete();
        RateLimiter::clear($this->attemptKey($email));
        session()->forget(['password_reset_email', 'password_reset_step', 'password_reset_verified_email']);
        $request->session()->regenerate();

        return redirect()->route('login')->with('success', 'Password reset successfully! You can now sign in.');
    }

    private function attemptKey(string $email): string
    {
        return 'pwd_otp_attempts:'.sha1(strtolower(trim($email)));
    }

    private function isExpired(?string $createdAt): bool
    {
        if (! $createdAt) {
            return true;
        }

        return Carbon::parse($createdAt)->addMinutes(self::OTP_EXPIRY_MINUTES)->isPast();
    }
}
