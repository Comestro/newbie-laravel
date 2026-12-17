<?php

namespace Tests\Feature\Security;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\RetailerProfile;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class Phase2SecurityTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_and_logout_are_not_exempt_from_csrf_middleware(): void
    {
        $middleware = app(ValidateCsrfToken::class);
        $method = new \ReflectionMethod($middleware, 'inExceptArray');

        $this->assertFalse($method->invoke($middleware, \Illuminate\Http\Request::create('/login', 'POST')));
        $this->assertFalse($method->invoke($middleware, \Illuminate\Http\Request::create('/logout', 'POST')));
        $this->assertTrue($method->invoke($middleware, \Illuminate\Http\Request::create('/webhooks/razorpay', 'POST')));
    }

    public function test_duplicate_fortify_password_reset_endpoint_is_disabled(): void
    {
        $this->post('/reset-password', [
            'token' => 'fake-token',
            'email' => 'user@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(404);
    }

    public function test_forgot_password_otp_locks_out_after_five_failed_attempts(): void
    {
        Mail::fake();

        User::factory()->create(['email' => 'lockout@example.com']);

        $this->post('/forgot-password/send-otp', ['email' => 'lockout@example.com'])->assertRedirect();

        for ($i = 0; $i < 5; $i++) {
            $this->post('/forgot-password/verify-otp', [
                'email' => 'lockout@example.com',
                'otp' => '999999',
            ])->assertSessionHasErrors('otp');
        }

        $this->assertDatabaseMissing('password_reset_tokens', ['email' => 'lockout@example.com']);
    }

    public function test_staff_with_customers_permission_cannot_modify_admin_or_staff_accounts(): void
    {
        $admin = User::factory()->create(['role' => UserRole::ADMIN]);
        $staff = User::factory()->create([
            'role' => UserRole::STAFF,
            'staff_permissions' => ['customers'],
        ]);
        $otherStaff = User::factory()->create([
            'role' => UserRole::STAFF,
            'staff_permissions' => ['orders'],
        ]);

        $this->actingAs($staff)->get("/admin/customers/{$admin->id}")->assertNotFound();
        $this->actingAs($staff)->put("/admin/customers/{$admin->id}", [
            'name' => 'Hacked',
            'email' => 'hacked@example.com',
        ])->assertNotFound();
        $this->actingAs($staff)->post("/admin/customers/{$admin->id}/toggle-active")->assertNotFound();
        $this->actingAs($staff)->post("/admin/customers/{$otherStaff->id}/toggle-active")->assertNotFound();

        $this->assertTrue($admin->fresh()->is_active);
        $this->assertTrue($otherStaff->fresh()->is_active);
    }

    public function test_kyc_documents_are_stored_privately_and_protected_from_unauthorized_access(): void
    {
        Storage::fake('local');
        Storage::fake('public');
        Mail::fake();

        $applicant = User::factory()->create(['role' => UserRole::USER]);
        $otherCustomer = User::factory()->create(['role' => UserRole::USER]);
        $ordersOnlyStaff = User::factory()->create([
            'role' => UserRole::STAFF,
            'staff_permissions' => ['orders'],
        ]);
        $retailerStaff = User::factory()->create([
            'role' => UserRole::STAFF,
            'staff_permissions' => ['retailers'],
        ]);

        $this->actingAs($applicant)->post('/apply-to-retailer', [
            'shop_name' => 'Secure Mart',
            'phone' => '9876543210',
            'line1' => '123 Market Rd',
            'city' => 'Purnea',
            'state' => 'Bihar',
            'pincode' => '854301',
            'aadhaar_card' => '123456789012',
            'shop_image' => UploadedFile::fake()->image('shop.jpg'),
            'aadhaar_front' => UploadedFile::fake()->image('front.jpg'),
            'aadhaar_back' => UploadedFile::fake()->image('back.jpg'),
        ])->assertRedirect();

        $profile = RetailerProfile::where('user_id', $applicant->id)->firstOrFail();
        $this->assertStringStartsWith('private://kyc-private/', (string) $profile->aadhaar_card_front);
        $this->assertStringStartsWith('private://kyc-private/', (string) $profile->aadhaar_card_back);

        // Unauthorized users get 403
        $this->actingAs($otherCustomer)->get("/kyc-documents/{$profile->id}/front")->assertForbidden();
        $this->actingAs($ordersOnlyStaff)->get("/kyc-documents/{$profile->id}/front")->assertForbidden();

        // Owner and authorized retailer reviewer get 200
        $this->actingAs($applicant)->get("/kyc-documents/{$profile->id}/front")->assertOk();
        $this->actingAs($retailerStaff)->get("/kyc-documents/{$profile->id}/back")->assertOk();

        // Index list masks Aadhaar number
        $this->actingAs($retailerStaff)
            ->get('/admin/review-retailer')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('requests.0.aadhaar_card', 'XXXX-XXXX-9012')
            );
    }

    public function test_order_success_and_order_view_prevent_idor(): void
    {
        $owner = User::factory()->create(['role' => UserRole::USER]);
        $other = User::factory()->create(['role' => UserRole::USER]);

        $order = Order::create([
            'user_id' => $owner->id,
            'order_number' => 'ORD00009999',
            'total_amount' => 500,
            'subtotal' => 500,
            'status' => OrderStatus::PENDING,
            'payment_status' => PaymentStatus::PENDING,
            'payment_method' => PaymentMethod::COD,
            'address' => ['line1' => 'Test'],
        ]);

        $this->actingAs($owner)->get("/order-success/{$order->order_number}")->assertOk();
        $this->actingAs($other)->get("/order-success/{$order->order_number}")->assertNotFound();
        $this->actingAs($other)->get("/order-view/{$order->order_number}")->assertNotFound();
    }

    public function test_demo_accounts_and_artisan_routes_are_preserved(): void
    {
        $this->seed(DatabaseSeeder::class);

        $this->assertDatabaseHas('users', ['email' => 'admin@newbie.com', 'role' => UserRole::ADMIN->value]);
        $this->assertDatabaseHas('users', ['email' => 'user@newbie.com', 'role' => UserRole::USER->value]);
        $this->assertDatabaseHas('users', ['email' => 'retailer@newbie.com', 'role' => UserRole::RETAILER->value]);

        $admin = User::where('email', 'admin@newbie.com')->firstOrFail();
        $this->actingAs($admin)->get('/artisan')->assertOk();
    }
}
