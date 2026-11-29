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
}

