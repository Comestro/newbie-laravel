<?php

namespace Tests\Feature\Admin;

use App\Enums\UserRole;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminBusinessSettingsTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_view_and_update_business_settings(): void
    {
        $admin = User::factory()->create(['role' => UserRole::ADMIN]);

        $this->actingAs($admin)
            ->get('/admin/settings')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Admin/Settings/Index')
                ->has('settings')
                ->has('business')
            );

        $this->actingAs($admin)
            ->post('/admin/settings/business', [
                'store_name' => 'Newbie Fresh Mart',
                'store_email' => 'contact@newbieservice.com',
                'store_phone' => '+91 9876543210',
                'store_gstin' => '27abcde1234f1z5',
                'store_pan' => 'abcde1234f',
                'store_address' => '101 Dairy Hub, Pune, MH - 411001',
            ])
            ->assertRedirect();

        $business = Setting::getBusinessConfig();

        $this->assertSame('Newbie Fresh Mart', $business['store_name']);
        $this->assertSame('contact@newbieservice.com', $business['store_email']);
        $this->assertSame('+91 9876543210', $business['store_phone']);
        $this->assertSame('27ABCDE1234F1Z5', $business['store_gstin']);
        $this->assertSame('ABCDE1234F', $business['store_pan']);
        $this->assertSame('101 Dairy Hub, Pune, MH - 411001', $business['store_address']);
    }

    public function test_non_admin_cannot_update_business_settings(): void
    {
        $user = User::factory()->create(['role' => UserRole::USER]);

        $this->actingAs($user)
            ->post('/admin/settings/business', [
                'store_name' => 'Unauthorized',
                'store_email' => 'hack@example.com',
            ])
            ->assertForbidden();
    }

    public function test_admin_can_update_delivery_settings_and_calculate_fee(): void
    {
        // Default: ₹40 below ₹499, FREE at/above ₹499
        $this->assertSame(40.0, Setting::calculateDeliveryFee(498));
        $this->assertSame(0.0, Setting::calculateDeliveryFee(499));
        $this->assertSame(0.0, Setting::calculateDeliveryFee(750));

        $admin = User::factory()->create(['role' => UserRole::ADMIN]);

        $this->actingAs($admin)
            ->post('/admin/settings/delivery', [
                'delivery_charge_enabled' => true,
                'delivery_charge_amount' => 50,
                'free_delivery_min_order' => 1000,
            ])
            ->assertRedirect();

        $this->assertSame(50.0, Setting::calculateDeliveryFee(999));
        $this->assertSame(0.0, Setting::calculateDeliveryFee(1000));

        // Disable delivery charge -> always ₹0
        $this->actingAs($admin)
            ->post('/admin/settings/delivery', [
                'delivery_charge_enabled' => false,
                'delivery_charge_amount' => 50,
                'free_delivery_min_order' => 1000,
            ])
            ->assertRedirect();

        $this->assertSame(0.0, Setting::calculateDeliveryFee(100));
    }

    public function test_non_admin_cannot_update_delivery_settings(): void
    {
        $user = User::factory()->create(['role' => UserRole::USER]);

        $this->actingAs($user)
            ->post('/admin/settings/delivery', [
                'delivery_charge_enabled' => false,
                'delivery_charge_amount' => 0,
                'free_delivery_min_order' => 0,
            ])
            ->assertForbidden();
    }

    public function test_business_settings_rejects_invalid_phone_gstin_and_pan(): void
    {
        $admin = User::factory()->create(['role' => UserRole::ADMIN]);

        $this->actingAs($admin)
            ->post('/admin/settings/business', [
                'store_name' => 'Newbie Services',
                'store_email' => 'support@newbieservice.com',
                'store_phone' => '4759834758345345345',
                'store_gstin' => 'INVALID_GST',
                'store_pan' => 'BADPAN',
            ])
            ->assertSessionHasErrors(['store_phone', 'store_gstin', 'store_pan']);
    }
}

