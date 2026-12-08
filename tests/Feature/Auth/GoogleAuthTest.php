<?php

namespace Tests\Feature\Auth;

use App\Enums\UserRole;
use App\Mail\WelcomeMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as SocialiteUser;
use Tests\TestCase;

class GoogleAuthTest extends TestCase
{
    use RefreshDatabase;

    private function mockSocialiteUser(
        string $id,
        string $name,
        string $email,
        ?string $avatar = null,
        bool $emailVerified = true
    ): void {
        $socialiteUser = new SocialiteUser();
        $socialiteUser->setRaw([
            'sub' => $id,
            'name' => $name,
            'email' => $email,
            'picture' => $avatar,
            'email_verified' => $emailVerified,
        ])->map([
            'id' => $id,
            'name' => $name,
            'email' => $email,
            'avatar' => $avatar,
        ]);

        Socialite::shouldReceive('driver')
            ->with('google')
            ->andReturnSelf();

        Socialite::shouldReceive('user')
            ->andReturn($socialiteUser);
    }

    public function test_google_redirect_returns_error_when_not_configured(): void
    {
        config([
            'services.google.client_id' => null,
            'services.google.client_secret' => null,
        ]);

        $this->get(route('auth.google.redirect'))
            ->assertRedirect(route('login'))
            ->assertSessionHasErrors('email');
    }

    public function test_google_redirect_redirects_to_google_when_configured(): void
    {
        config([
            'services.google.client_id' => 'test-client-id',
            'services.google.client_secret' => 'test-client-secret',
            'services.google.redirect' => 'http://localhost/auth/google/callback',
        ]);

        $response = $this->get(route('auth.google.redirect'));
        $response->assertRedirect();
        $this->assertStringContainsString('accounts.google.com', (string) $response->headers->get('Location'));
    }

    public function test_google_callback_creates_verified_customer_regenerates_session_and_queues_welcome_mail(): void
    {
        Mail::fake();

        $this->startSession();
        $oldSessionId = session()->getId();

        $this->mockSocialiteUser(
            'google-12345',
            'Riya Sharma',
            'riya.sharma@example.com',
            'https://lh3.googleusercontent.com/a/avatar.png',
            true
        );

        $this->get(route('auth.google.callback'))
            ->assertRedirect(route('home'));

        $this->assertAuthenticated();
        $this->assertNotSame($oldSessionId, session()->getId());

        $user = User::where('email', 'riya.sharma@example.com')->firstOrFail();
        $this->assertSame('google-12345', $user->google_id);
        $this->assertSame('Riya Sharma', $user->name);
        $this->assertSame(UserRole::USER, $user->role);
        $this->assertNotNull($user->email_verified_at);
        $this->assertSame('https://lh3.googleusercontent.com/a/avatar.png', $user->profile_pic);
        $this->assertSame(1, User::where('email', 'riya.sharma@example.com')->count());

        Mail::assertQueued(WelcomeMail::class, fn (WelcomeMail $mail) => $mail->hasTo('riya.sharma@example.com'));
    }

    public function test_google_callback_handles_missing_name_using_email_prefix(): void
    {
        Mail::fake();

        $this->mockSocialiteUser('google-noname', '', 'noname.user@example.com');

        $this->get(route('auth.google.callback'))
            ->assertRedirect(route('home'));

        $user = User::where('email', 'noname.user@example.com')->firstOrFail();
        $this->assertSame('Noname.user', $user->name);
    }

    public function test_google_callback_logs_in_existing_google_user_without_duplicate(): void
    {
        $existing = User::factory()->create([
            'email' => 'existing.google@example.com',
            'google_id' => 'google-existing-1',
            'role' => UserRole::USER,
            'is_active' => true,
        ]);

        $this->mockSocialiteUser('google-existing-1', 'Existing User', 'existing.google@example.com');

        $this->get(route('auth.google.callback'))
            ->assertRedirect(route('home'));

        $this->assertAuthenticatedAs($existing);
        $this->assertSame(1, User::where('email', 'existing.google@example.com')->count());
    }

    public function test_google_callback_links_existing_retailer_and_preserves_role_and_custom_avatar(): void
    {
        $retailer = User::factory()->create([
            'email' => 'shop@example.com',
            'role' => UserRole::RETAILER,
            'profile_pic' => 'https://ik.imagekit.io/man96/custom-avatar.jpg',
            'is_active' => true,
        ]);

        $this->mockSocialiteUser(
            'google-ret-99',
            'Shop Owner',
            'shop@example.com',
            'https://lh3.googleusercontent.com/a/new-avatar.png'
        );

        $this->get(route('auth.google.callback'))
            ->assertRedirect(route('retailer.dashboard'));

        $this->assertAuthenticatedAs($retailer);
        $retailer->refresh();
        $this->assertSame('google-ret-99', $retailer->google_id);
        $this->assertSame(UserRole::RETAILER, $retailer->role);
        $this->assertSame('https://ik.imagekit.io/man96/custom-avatar.jpg', $retailer->profile_pic);
    }

    public function test_google_callback_rejects_unverified_google_email(): void
    {
        $this->mockSocialiteUser(
            'google-unverified',
            'Unverified User',
            'unverified@example.com',
            null,
            false
        );

        $this->get(route('auth.google.callback'))
            ->assertRedirect(route('login'))
            ->assertSessionHasErrors('email');

        $this->assertGuest();
        $this->assertDatabaseMissing('users', ['email' => 'unverified@example.com']);
    }

    public function test_google_callback_rejects_missing_email(): void
    {
        $this->mockSocialiteUser('google-noemail', 'No Email', '');

        $this->get(route('auth.google.callback'))
            ->assertRedirect(route('login'))
            ->assertSessionHasErrors('email');

        $this->assertGuest();
    }

    public function test_google_callback_rejects_conflicting_google_id_association(): void
    {
        User::factory()->create([
            'email' => 'victim@example.com',
            'google_id' => 'google-original',
            'is_active' => true,
        ]);

        $this->mockSocialiteUser('google-different', 'Attacker', 'victim@example.com');

        $this->get(route('auth.google.callback'))
            ->assertRedirect(route('login'))
            ->assertSessionHasErrors('email');

        $this->assertGuest();
    }

    public function test_google_callback_blocks_inactive_user(): void
    {
        User::factory()->create([
            'email' => 'blocked@example.com',
            'google_id' => 'google-blocked',
            'is_active' => false,
        ]);

        $this->mockSocialiteUser('google-blocked', 'Blocked User', 'blocked@example.com');

        $this->get(route('auth.google.callback'))
            ->assertRedirect(route('login'))
            ->assertSessionHasErrors('email');

        $this->assertGuest();
    }

    public function test_google_callback_handles_oauth_failure_gracefully(): void
    {
        Socialite::shouldReceive('driver')
            ->with('google')
            ->andReturnSelf();

        Socialite::shouldReceive('user')
            ->andThrow(new \RuntimeException('Invalid state'));

        $this->get(route('auth.google.callback'))
            ->assertRedirect(route('login'))
            ->assertSessionHasErrors('email');

        $this->assertGuest();
    }

    public function test_logout_destroys_session_after_google_login_and_email_password_login_still_works(): void
    {
        $user = User::factory()->create([
            'email' => 'dual@example.com',
            'password' => Hash::make('secret123'),
            'role' => UserRole::USER,
            'is_active' => true,
        ]);

        $this->mockSocialiteUser('google-dual', 'Dual User', 'dual@example.com');

        $this->get(route('auth.google.callback'))
            ->assertRedirect(route('home'));
        $this->assertAuthenticatedAs($user);

        $this->post('/logout')->assertRedirect('/');
        $this->assertGuest();

        $this->post('/login', [
            'email' => 'dual@example.com',
            'password' => 'secret123',
        ])->assertRedirect(route('home'));

        $this->assertAuthenticatedAs($user);
    }
}
