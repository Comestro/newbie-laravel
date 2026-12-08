<?php

namespace App\Http\Controllers\Auth;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Responses\LoginResponse;
use App\Mail\WelcomeMail;
use App\Models\User;
use App\Notifications\NewUserRegisteredNotification;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;
use Symfony\Component\HttpFoundation\Response;

class GoogleAuthController extends Controller
{
    public function redirect(): Response
    {
        if (empty(config('services.google.client_id')) || empty(config('services.google.client_secret'))) {
            return redirect()->route('login')->withErrors([
                'email' => 'Google login is not configured yet.',
            ]);
        }

        return Socialite::driver('google')->redirect();
    }

    public function callback(Request $request): Response|RedirectResponse
    {
        try {
            $googleUser = Socialite::driver('google')->user();
        } catch (\Throwable $e) {
            Log::warning('Google OAuth callback failed: ' . $e->getMessage());

            return redirect()->route('login')->withErrors([
                'email' => 'Unable to sign in with Google. Please try again.',
            ]);
        }

        $email = strtolower(trim((string) $googleUser->getEmail()));
        $googleId = trim((string) $googleUser->getId());
        $rawAttributes = is_array($googleUser->user ?? null) ? $googleUser->user : [];
        $isEmailVerified = ($rawAttributes['email_verified'] ?? $rawAttributes['verified_email'] ?? false) === true;

        if ($email === '' || $googleId === '') {
            return redirect()->route('login')->withErrors([
                'email' => 'Google account did not provide a valid email address.',
            ]);
        }

        if (!$isEmailVerified) {
            return redirect()->route('login')->withErrors([
                'email' => 'Your Google email address is not verified.',
            ]);
        }

        try {
            $userByGoogleId = User::where('google_id', $googleId)->first();
            $userByEmail = User::whereRaw('LOWER(email) = ?', [$email])->first();

            if ($userByGoogleId && $userByEmail && $userByGoogleId->id !== $userByEmail->id) {
                return redirect()->route('login')->withErrors([
                    'email' => 'This Google account conflicts with an existing account.',
                ]);
            }

            if ($userByEmail && !$userByGoogleId && !empty($userByEmail->google_id)) {
                return redirect()->route('login')->withErrors([
                    'email' => 'This email is already linked to a different Google account.',
                ]);
            }

            $user = $userByGoogleId ?? $userByEmail;

            if ($user) {
                if (!$user->is_active) {
                    return redirect()->route('login')->withErrors([
                        'email' => 'Your account has been deactivated.',
                    ]);
                }

                $updates = [];
                if (empty($user->google_id)) {
                    $updates['google_id'] = $googleId;
                }
                if (empty($user->email_verified_at)) {
                    $updates['email_verified_at'] = now();
                }
                if (empty($user->profile_pic) && !empty($googleUser->getAvatar())) {
                    $updates['profile_pic'] = $googleUser->getAvatar();
                }
                if (!empty($updates)) {
                    $user->update($updates);
                }
            } else {
                $fallbackName = Str::before($email, '@') ?: 'Newbie User';
                $user = User::create([
                    'name' => trim((string) $googleUser->getName()) ?: $fallbackName,
                    'email' => $email,
                    'google_id' => $googleId,
                    'email_verified_at' => now(),
                    'password' => Hash::make(Str::random(32)),
                    'role' => UserRole::USER,
                    'profile_pic' => $googleUser->getAvatar(),
                    'is_active' => true,
                ]);

                NewUserRegisteredNotification::notifyAdmins($user, null);

                try {
                    Mail::to($user->email)->queue(new WelcomeMail($user));
                } catch (\Throwable $e) {
                    Log::warning('Failed to queue welcome email for Google user: ' . $e->getMessage());
                }
            }
        } catch (\Throwable $e) {
            Log::error('Google OAuth database error: ' . $e->getMessage());

            return redirect()->route('login')->withErrors([
                'email' => 'Unable to complete Google sign-in right now. Please try again.',
            ]);
        }

        Auth::login($user, true);
        $request->session()->regenerate();

        return app(LoginResponse::class)->toResponse($request);
    }
}
