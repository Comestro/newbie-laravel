<?php

namespace Tests\Feature\Admin;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminStaffTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_crud_staff_and_assign_module_permissions(): void
    {
        $admin = User::factory()->create(['role' => UserRole::ADMIN]);

        $this->actingAs($admin)->get('/admin/staff')->assertOk();

        // Create staff with only orders and products access
        $this->actingAs($admin)->post('/admin/staff', [
            'name' => 'Order Staff',
            'email' => 'staff@newbie.com',
            'phone' => '9876543210',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'staff_permissions' => ['orders', 'products'],
            'is_active' => true,
        ])->assertRedirect('/admin/staff');

        $staff = User::where('email', 'staff@newbie.com')->firstOrFail();
        $this->assertSame(UserRole::STAFF, $staff->role);
        $this->assertSame(['orders', 'products'], $staff->staff_permissions);

        // Update permissions to only coupons
        $this->actingAs($admin)->put("/admin/staff/{$staff->id}", [
            'name' => 'Coupon Staff',
            'email' => 'staff@newbie.com',
            'phone' => '9876543210',
            'staff_permissions' => ['coupons'],
            'is_active' => true,
        ])->assertRedirect('/admin/staff');

        $staff->refresh();
        $this->assertSame('Coupon Staff', $staff->name);
        $this->assertSame(['coupons'], $staff->staff_permissions);

        // Toggle active
        $this->actingAs($admin)->post("/admin/staff/{$staff->id}/toggle-active")->assertRedirect();
        $this->assertFalse($staff->fresh()->is_active);

        // Delete staff
        $this->actingAs($admin)->delete("/admin/staff/{$staff->id}")->assertRedirect('/admin/staff');
        $this->assertDatabaseMissing('users', ['id' => $staff->id]);
    }

    public function test_staff_can_only_access_permitted_modules_and_redirects_to_first_permitted_route(): void
    {
        $staff = User::factory()->create([
            'role' => UserRole::STAFF,
            'staff_permissions' => ['products', 'orders'],
            'is_active' => true,
        ]);

        // Login redirects to first permitted admin module (/admin/products)
        $this->post('/login', [
            'email' => $staff->email,
            'password' => 'password',
        ])->assertRedirect('/admin/products');

        // Permitted modules return 200
        $this->actingAs($staff)->get('/admin/products')->assertOk();
        $this->actingAs($staff)->get('/admin/orders')->assertOk();

        // Unpermitted modules and super-admin-only routes return 403
        $this->actingAs($staff)->get('/admin/dashboard')->assertForbidden();
        $this->actingAs($staff)->get('/admin/settings')->assertForbidden();
        $this->actingAs($staff)->get('/admin/staff')->assertForbidden();
        $this->actingAs($staff)->get('/artisan')->assertForbidden();
    }

    public function test_non_admin_cannot_access_staff_management(): void
    {
        $customer = User::factory()->create(['role' => UserRole::USER]);

        $this->actingAs($customer)->get('/admin/staff')->assertForbidden();
    }

    public function test_staff_validation_requires_valid_name_and_phone(): void
    {
        $admin = User::factory()->create(['role' => UserRole::ADMIN]);

        $this->actingAs($admin)->post('/admin/staff', [
            'name' => '345rtygfdefg',
            'email' => 'badstaff@newbie.com',
            'phone' => '12345',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'staff_permissions' => ['orders'],
        ])->assertSessionHasErrors(['name', 'phone']);
    }
}

