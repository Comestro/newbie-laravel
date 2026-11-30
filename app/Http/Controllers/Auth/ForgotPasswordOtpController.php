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
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ForgotPasswordOtpController extends Controller
{
    private const OTP_EXPIRY_MINUTES = 10;

    public function show(): Response
    {
        $email = strtolower(trim((string) session('password_reset_email', '')));
        $step = (string) session('password_reset_step', 'email');

        if ($step !== 'email') {
            $record = $email !== ''
                ? DB::table('password_reset_tokens')->where('email', $email)->first()
                : null;

            if (!$record || $this->isExpired($record->created_at)) {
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
            'email' => 'required|email|exists:users,email',
        ], [
            'email.exists' => "We couldn't find an account with that email address.",
        ]);

        $email = strtolower(trim($validated['email']));
        $user = User::where('email', $email)->firstOrFail();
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

        session([
            'password_reset_email' => $user->email,
            'password_reset_step' => 'otp',
        ]);
        session()->forget('password_reset_verified_email');

        return back()->with('success', 'A 6-digit OTP has been sent to your email.');
    }

    public function verifyOtp(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'email' => 'required|email',
            'otp' => 'required|digits:6',
        ]);

        $email = strtolower(trim($validated['email']));
        $record = DB::table('password_reset_tokens')->where('email', $email)->first();

        if (!$record || $this->isExpired($record->created_at)) {
            if ($record) {
                DB::table('password_reset_tokens')->where('email', $email)->delete();
            }
            throw ValidationException::withMessages([
                'otp' => ['OTP has expired. Please request a new one.'],
            ]);
        }

        if (!Hash::check($validated['otp'], $record->token)) {
            throw ValidationException::withMessages([
                'otp' => ['Invalid OTP. Please check and try again.'],
            ]);
        }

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
            'email' => 'required|email|exists:users,email',
            'password' => 'required|string|min:8|confirmed',
        ]);

        $email = strtolower(trim($validated['email']));
        $record = DB::table('password_reset_tokens')->where('email', $email)->first();

        if (
            !$record ||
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
        ])->save();

        DB::table('password_reset_tokens')->where('email', $email)->delete();
        session()->forget(['password_reset_email', 'password_reset_step', 'password_reset_verified_email']);

        return redirect()->route('login')->with('success', 'Password reset successfully! You can now sign in.');
    }

    private function isExpired(?string $createdAt): bool
    {
        if (!$createdAt) {
            return true;
        }

        return Carbon::parse($createdAt)->addMinutes(self::OTP_EXPIRY_MINUTES)->isPast();
    }
}
