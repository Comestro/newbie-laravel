<?php

namespace Tests\Feature\Customer;

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class PortalRoutesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_public_routes_render_inertia(): void
    {
        $this->get('/')->assertStatus(200);
        $this->get('/login')->assertStatus(200);
        $this->get('/register')->assertStatus(200);
        $this->get('/forgot-password')->assertStatus(200);
    }

    public function test_user_can_access_customer_portal(): void
    {
        $user = User::where('email', 'user@newbie.com')->first();
        $this->actingAs($user)->get('/my-orders')->assertStatus(200);
        $this->actingAs($user)->get('/my-addresses')->assertStatus(200);
        $this->actingAs($user)->get('/wishlist')->assertStatus(200);
        $this->actingAs($user)->get('/profile')->assertStatus(200);
        $this->actingAs($user)->get('/apply-to-retailer')->assertStatus(200);
    }

    public function test_admin_can_access_admin_panel(): void
    {
        $admin = User::where('email', 'admin@newbie.com')->first();
        $this->actingAs($admin)->get('/admin/dashboard')->assertStatus(200);
        $this->actingAs($admin)->get('/admin/products')->assertStatus(200);
        $this->actingAs($admin)->get('/admin/products/create')->assertStatus(200);
        $this->actingAs($admin)->get('/admin/orders')->assertStatus(200);
        $this->actingAs($admin)->get('/admin/review-retailer')->assertStatus(200);
        $this->actingAs($admin)->get('/admin/customers')->assertStatus(200);
        $this->actingAs($admin)->get('/admin/categories')->assertStatus(200);
        $this->actingAs($admin)->get('/admin/categories/create')->assertStatus(200);
    }

    public function test_retailer_can_access_retailer_portal(): void
    {
        $retailer = User::where('email', 'retailer@newbie.com')->first();
        $this->actingAs($retailer)->get('/retailer/dashboard')->assertStatus(200);
        $this->actingAs($retailer)->get('/retailer/quick-order')->assertStatus(200);
        $this->actingAs($retailer)->get('/retailer/orders')->assertStatus(200);
        $this->actingAs($retailer)->get('/retailer/addresses')->assertStatus(200);
        $this->actingAs($retailer)->get('/retailer/wishlist')->assertStatus(200);
        $this->actingAs($retailer)->get('/retailer/profile')->assertStatus(200);
        $this->actingAs($retailer)->get('/retailer/kyc')->assertStatus(200);
    }

    public function test_customer_cannot_access_retailer_panel_routes(): void
    {
        $customer = User::where('email', 'user@newbie.com')->firstOrFail();

        $this->actingAs($customer)->get('/retailer/dashboard')->assertForbidden();
        $this->actingAs($customer)->get('/retailer/quick-order')->assertForbidden();
        $this->actingAs($customer)->get('/retailer/orders')->assertForbidden();
        $this->actingAs($customer)->get('/retailer/addresses')->assertForbidden();
        $this->actingAs($customer)->get('/retailer/wishlist')->assertForbidden();
        $this->actingAs($customer)->get('/retailer/profile')->assertForbidden();
        $this->actingAs($customer)->get('/retailer/kyc')->assertForbidden();
        $this->actingAs($customer)->post('/retailer/quick-order', [])->assertForbidden();
        $this->actingAs($customer)->postJson('/retailer/quick-order/apply-coupon', [])->assertForbidden();
        $this->actingAs($customer)->postJson('/retailer/quick-order/razorpay', [])->assertForbidden();
    }

    public function test_store_address_validates_required_fields(): void
    {
        $user = User::where('email', 'user@newbie.com')->first();
        $response = $this->actingAs($user)->post('/my-addresses', []);

        $response->assertSessionHasErrors([
            'label',
            'line1',
            'city',
            'state',
            'pincode',
            'phone',
        ]);
    }

    public function test_user_cannot_update_profile_with_numeric_name_or_invalid_phone(): void
    {
        $user = User::where('email', 'user@newbie.com')->first();
        $response = $this->actingAs($user)->post('/profile', [
            'name' => '87943',
            'email' => 'user@newbie.com',
            'phone' => '787878787878',
        ]);

        $response->assertSessionHasErrors(['name', 'phone']);
    }

    public function test_user_can_update_profile_with_valid_details(): void
    {
        $user = User::where('email', 'user@newbie.com')->first();
        $response = $this->actingAs($user)->post('/profile', [
            'name' => 'Ramesh Kumar',
            'email' => 'tampered-email@example.com',
            'phone' => '9876543210',
        ]);

        $response->assertSessionHasNoErrors();
        $response->assertRedirect();

        $user->refresh();
        $this->assertEquals('Ramesh Kumar', $user->name);
        $this->assertEquals('user@newbie.com', $user->email);
        $this->assertEquals('9876543210', $user->phone);
    }

    public function test_store_address_validates_phone_and_pincode_and_pincode_lookup_works(): void
    {
        $user = User::where('email', 'user@newbie.com')->first();

        $this->actingAs($user)->post('/my-addresses', [
            'label' => 'Home',
            'line1' => '123 Main St',
            'city' => 'Patna',
            'state' => 'Bihar',
            'pincode' => '8000',
            'phone' => '12345',
        ])->assertSessionHasErrors(['phone', 'pincode']);

        Http::fake([
            'https://api.postalpincode.in/pincode/800001' => Http::response([
                [
                    'Status' => 'Success',
                    'PostOffice' => [
                        ['District' => 'Patna', 'State' => 'Bihar'],
                    ],
                ],
            ], 200),
        ]);

        $this->getJson('/pincode/800001')
            ->assertOk()
            ->assertJson([
                'found' => true,
                'city' => 'Patna',
                'state' => 'Bihar',
            ]);
    }

    public function test_deactivated_user_cannot_login_and_is_logged_out_if_active_session_exists(): void
    {
        $user = User::factory()->create([
            'is_active' => false,
            'password' => bcrypt('password'),
        ]);

        // 1. Deactivated user cannot log in
        $this->post('/login', [
            'email' => $user->email,
            'password' => 'password',
        ])->assertSessionHasErrors('email');

        $this->assertGuest();

        // 2. Active session for deactivated user is logged out
        $this->actingAs($user)
            ->get('/profile')
            ->assertRedirect(route('login'))
            ->assertSessionHasErrors('email');

        $this->assertGuest();

        // 3. Reactivating allows login
        $user->update(['is_active' => true]);

        $this->post('/login', [
            'email' => $user->email,
            'password' => 'password',
        ])->assertRedirect('/');

        $this->assertAuthenticatedAs($user);
    }

    public function test_login_shows_separate_error_messages_for_email_and_password(): void
    {
        $user = User::factory()->create([
            'password' => bcrypt('secret-pass'),
        ]);

        // Unknown email -> email field error only
        $this->post('/login', [
            'email' => 'nonexistent@example.com',
            'password' => 'secret-pass',
        ])
            ->assertSessionHasErrors([
                'email' => 'No account found with this email address.',
            ])
            ->assertSessionDoesntHaveErrors(['password']);

        // Valid email + wrong password -> password field error only
        $this->post('/login', [
            'email' => $user->email,
            'password' => 'wrong-password',
        ])
            ->assertSessionHasErrors([
                'password' => 'The provided password is incorrect.',
            ])
            ->assertSessionDoesntHaveErrors(['email']);
    }

    public function test_login_and_register_clear_unauthorized_intended_url(): void
    {
        $customer = User::factory()->create([
            'password' => bcrypt('secret-pass'),
        ]);

        // Visiting admin route while guest sets url.intended to /admin/dashboard
        $this->get('/admin/dashboard')->assertRedirect('/login');

        $this->post('/login', [
            'email' => $customer->email,
            'password' => 'secret-pass',
        ])->assertRedirect(route('home'));

        $this->post('/logout');

        // Visiting retailer route while guest sets url.intended to /retailer/dashboard
        $this->get('/retailer/dashboard')->assertRedirect('/login');

        \Illuminate\Support\Facades\Mail::fake();

        $this->post('/register/send-otp', [
            'name' => 'Fresh Customer',
            'email' => 'fresh.customer@example.com',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'role' => 'USER',
        ])->assertRedirect();

        $otp = \Illuminate\Support\Facades\Mail::queued(\App\Mail\RegistrationOtpMail::class)->last()->otp;
        $this->post('/register/verify-otp', ['otp' => $otp])->assertRedirect(route('home'));
    }
}
