<?php

namespace App\Http\Controllers\Auth;

use App\Actions\Fortify\CreateNewUser;
use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Http\Controllers\Controller;
use App\Http\Responses\RegisterResponse;
use App\Mail\RegistrationOtpMail;
use Illuminate\Database\QueryException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class RegisterOtpController extends Controller
{
    use PasswordValidationRules, ProfileValidationRules;

    private const OTP_EXPIRY_MINUTES = 10;
    private const RESEND_COOLDOWN_SECONDS = 60;
    private const MAX_VERIFY_ATTEMPTS = 5;

    public function show(): Response
    {
        $step = (string) session('registration_step', 'details');
        $pending = session('pending_registration');
        $email = is_array($pending) ? strtolower(trim((string) ($pending['email'] ?? ''))) : '';
        $resendAfter = 0;

        if ($step === 'otp') {
            $record = $email !== ''
                ? DB::table('password_reset_tokens')->where('email', $this->tokenKey($email))->first()
                : null;
            if (!$record || $this->isExpired($record->created_at ?? null)) {
                if ($email !== '') {
                    DB::table('password_reset_tokens')->where('email', $this->tokenKey($email))->delete();
                }
                $step = 'details';
                session()->forget(['registration_step', 'registration_email', 'pending_registration']);
            } else {
                $elapsed = max(0, (int) Carbon::parse($record->created_at)->diffInSeconds(now()));
                $resendAfter = max(0, self::RESEND_COOLDOWN_SECONDS - $elapsed);
            }
        } else {
            session()->forget(['registration_step', 'registration_email', 'pending_registration']);
        }

        return Inertia::render('Auth/Register', [
            'initialStep' => $step,
            'initialEmail' => $step === 'otp' ? $email : '',
            'resendAfter' => $resendAfter,
        ]);
    }

    public function sendOtp(Request $request): RedirectResponse
    {
        $normalized = $request->all();
        if (isset($normalized['email'])) {
            $normalized['email'] = strtolower(trim((string) $normalized['email']));
        }

        $validated = validator($normalized, [
            ...$this->profileRules(),
            'password' => $this->passwordRules(),
            'role' => ['nullable', 'string', 'in:USER,RETAILER'],
            'shop_name' => ['required_if:role,RETAILER', 'nullable', 'string', 'max:255'],
        ], [
            'email.unique' => 'This email is already registered.',
        ])->validate();

        $email = strtolower(trim($validated['email']));
        $name = Str::title(trim($validated['name']));
        $otp = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => $this->tokenKey($email)],
            [
                'token' => Hash::make($otp),
                'created_at' => now(),
            ]
        );

        session([
            'pending_registration' => [
                'name' => $name,
                'email' => $email,
                'password_encrypted' => Crypt::encryptString($validated['password']),
                'role' => $validated['role'] ?? 'USER',
                'shop_name' => $validated['shop_name'] ?? null,
            ],
            'registration_step' => 'otp',
            'registration_email' => $email,
        ]);

        RateLimiter::clear($this->attemptKey($email));

        $this->queueOtpEmail($email, $name, $otp);

        return back()->with('success', 'A 6-digit verification OTP has been sent to your email.');
    }

    public function resendOtp(): RedirectResponse
    {
        $pending = session('pending_registration');
        if (!is_array($pending) || empty($pending['email'])) {
            session()->forget(['registration_step', 'registration_email', 'pending_registration']);
            return redirect('/register')->with('error', 'Your registration session expired. Please fill in your details again.');
        }

        $email = strtolower(trim((string) $pending['email']));
        $name = Str::title(trim((string) ($pending['name'] ?? 'Customer')));
        $otp = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        Cache::lock('reg_otp_resend:' . sha1($email), 5)->block(2, function () use ($email, $otp) {
            $existing = DB::table('password_reset_tokens')->where('email', $this->tokenKey($email))->first();
            $remaining = $existing && $existing->created_at
                ? max(0, self::RESEND_COOLDOWN_SECONDS - (int) Carbon::parse($existing->created_at)->diffInSeconds(now()))
                : 0;

            if ($remaining > 0) {
                throw ValidationException::withMessages([
                    'otp' => ["Please wait {$remaining} seconds before requesting a new OTP."],
                ]);
            }

            DB::table('password_reset_tokens')->updateOrInsert(
                ['email' => $this->tokenKey($email)],
                [
                    'token' => Hash::make($otp),
                    'created_at' => now(),
                ]
            );
        });

        RateLimiter::clear($this->attemptKey($email));
        session(['registration_step' => 'otp']);

        $this->queueOtpEmail($email, $name, $otp);

        return back()->with('success', 'A new 6-digit verification OTP has been sent to your email.');
    }

    public function backToDetails(): RedirectResponse
    {
        $pending = session('pending_registration');
        $email = is_array($pending) ? strtolower(trim((string) ($pending['email'] ?? ''))) : '';
        if ($email !== '') {
            DB::table('password_reset_tokens')->where('email', $this->tokenKey($email))->delete();
        }
        session()->forget(['pending_registration', 'registration_step', 'registration_email']);

        return redirect('/register');
    }

    public function verifyOtp(Request $request, CreateNewUser $creator, RegisterResponse $registerResponse)
    {
        $validated = $request->validate([
            'otp' => ['required', 'digits:6'],
        ]);

        $pending = session('pending_registration');
        if (!is_array($pending) || empty($pending['email']) || empty($pending['password_encrypted'])) {
            throw ValidationException::withMessages([
                'otp' => ['Registration session expired. Please fill in your details again.'],
            ]);
        }

        $email = strtolower(trim((string) $pending['email']));
        $attemptKey = $this->attemptKey($email);

        if (RateLimiter::tooManyAttempts($attemptKey, self::MAX_VERIFY_ATTEMPTS)) {
            $seconds = RateLimiter::availableIn($attemptKey);
            throw ValidationException::withMessages([
                'otp' => ["Too many failed OTP attempts. Please try again in {$seconds} seconds or request a new OTP."],
            ]);
        }

        $record = DB::table('password_reset_tokens')->where('email', $this->tokenKey($email))->first();

        if (!$record || $this->isExpired($record->created_at ?? null)) {
            DB::table('password_reset_tokens')->where('email', $this->tokenKey($email))->delete();
            throw ValidationException::withMessages([
                'otp' => ['OTP has expired. Please request a new one.'],
            ]);
        }

        if (!Hash::check($validated['otp'], (string) ($record->token ?? ''))) {
            RateLimiter::hit($attemptKey, self::OTP_EXPIRY_MINUTES * 60);

            if (RateLimiter::tooManyAttempts($attemptKey, self::MAX_VERIFY_ATTEMPTS)) {
                DB::table('password_reset_tokens')->where('email', $this->tokenKey($email))->delete();
                throw ValidationException::withMessages([
                    'otp' => ['Too many incorrect OTP attempts. Your OTP has been invalidated; please request a new one.'],
                ]);
            }

            throw ValidationException::withMessages([
                'otp' => ['Invalid OTP. Please check and try again.'],
            ]);
        }

        try {
            $plainPassword = Crypt::decryptString((string) $pending['password_encrypted']);
        } catch (\Throwable) {
            session()->forget(['pending_registration', 'registration_step', 'registration_email']);
            throw ValidationException::withMessages([
                'otp' => ['Registration session invalid. Please fill in your details again.'],
            ]);
        }

        try {
            $user = DB::transaction(function () use ($creator, $pending, $email, $plainPassword) {
                $user = $creator->create([
                    'name' => $pending['name'],
                    'email' => $email,
                    'password' => $plainPassword,
                    'password_confirmation' => $plainPassword,
                    'role' => $pending['role'] ?? 'USER',
                    'shop_name' => $pending['shop_name'] ?? null,
                ]);

                $user->forceFill(['email_verified_at' => now()])->save();

                DB::table('password_reset_tokens')->where('email', $this->tokenKey($email))->delete();

                return $user;
            });
        } catch (QueryException) {
            throw ValidationException::withMessages([
                'otp' => ['This email is already registered. Please sign in instead.'],
            ]);
        }

        RateLimiter::clear($attemptKey);
        session()->forget(['pending_registration', 'registration_step', 'registration_email']);

        Auth::login($user);
        $request->session()->regenerate();

        return $registerResponse->toResponse($request);
    }

    private function tokenKey(string $email): string
    {
        return 'reg:' . $email;
    }

    private function attemptKey(string $email): string
    {
        return 'reg_otp_attempts:' . sha1($email);
    }

    private function isExpired(?string $createdAt): bool
    {
        if (!$createdAt) {
            return true;
        }

        return Carbon::parse($createdAt)->addMinutes(self::OTP_EXPIRY_MINUTES)->isPast();
    }

    private function queueOtpEmail(string $email, string $name, string $otp): void
    {
        try {
            Mail::to($email)->queue(new RegistrationOtpMail($name, $otp));
        } catch (\Throwable $e) {
            Log::warning('Failed to queue registration OTP email', [
                'email' => $email,
                'error' => $e->getMessage(),
            ]);
        }
    }
}

