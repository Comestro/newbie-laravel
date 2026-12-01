<?php

namespace Tests\Feature\Admin;

use App\Enums\UserRole;
use App\Mail\WelcomeMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class AdminCreateRetailerTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_create_verified_retailer_directly(): void
    {
        Mail::fake();

        $admin = User::factory()->create(['role' => UserRole::ADMIN]);

        $this->actingAs($admin)
            ->post('/admin/review-retailer', [
                'name' => 'rohan sharma',
                'email' => 'rohan.retailer@example.com',
                'phone' => '9876543210',
                'password' => 'secret123',
                'shop_name' => 'sharma general store',
                'line1' => '12 Station Road',
                'city' => 'Purnea',
                'state' => 'Bihar',
                'pincode' => '854301',
                'gst_number' => '10abcde1234f1z5',
                'aadhaar_card' => '123456789012',
                'verify_immediately' => true,
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $retailer = User::where('email', 'rohan.retailer@example.com')->first();
        $this->assertNotNull($retailer);
        $this->assertSame(UserRole::RETAILER, $retailer->role);
        $this->assertSame('Rohan Sharma', $retailer->name);
        $this->assertNotNull($retailer->email_verified_at);

        $profile = $retailer->retailerProfile;
        $this->assertNotNull($profile);
        $this->assertSame('Sharma General Store', $profile->shop_name);
        $this->assertSame('10ABCDE1234F1Z5', $profile->gst_number);
        $this->assertSame('VERIFIED', $profile->status);
        $this->assertTrue($retailer->isKycApproved());

        Mail::assertQueued(WelcomeMail::class, fn (WelcomeMail $mail) => $mail->hasTo('rohan.retailer@example.com'));
    }

    public function test_admin_can_create_pending_retailer(): void
    {
        Mail::fake();

        $admin = User::factory()->create(['role' => UserRole::ADMIN]);

        $this->actingAs($admin)
            ->post('/admin/review-retailer', [
                'name' => 'amit kumar',
                'email' => 'amit@example.com',
                'phone' => '9876543210',
                'password' => 'secret123',
                'shop_name' => 'Amit Dairy',
                'line1' => 'Main Market',
                'city' => 'Purnea',
                'state' => 'Bihar',
                'pincode' => '854301',
                'verify_immediately' => false,
            ])
            ->assertRedirect();

        $retailer = User::where('email', 'amit@example.com')->first();
        $this->assertNotNull($retailer);
        $this->assertSame('PENDING', $retailer->retailerProfile->status);
    }

    public function test_non_admin_cannot_create_retailer(): void
    {
        $user = User::factory()->create(['role' => UserRole::USER]);

        $this->actingAs($user)
            ->post('/admin/review-retailer', [
                'name' => 'Test',
                'email' => 'test@example.com',
                'password' => 'secret123',
                'shop_name' => 'Test Shop',
                'line1' => '10 Test Street',
                'city' => 'Purnea',
                'state' => 'Bihar',
                'pincode' => '854301',
            ])
            ->assertForbidden();
    }

    public function test_admin_can_edit_verified_retailer_details_and_kyc(): void
    {
        $admin = User::factory()->create(['role' => UserRole::ADMIN]);
        $retailer = User::factory()->create([
            'role' => UserRole::RETAILER,
            'name' => 'Old Name',
            'email' => 'old.retailer@example.com',
            'phone' => '9876543210',
        ]);

        \App\Models\RetailerProfile::create([
            'user_id' => $retailer->id,
            'shop_name' => 'Old Shop',
            'shop_address' => 'Old Address',
            'gst_number' => '10OLD00001Z5',
            'aadhaar_card' => '111122223333',
            'status' => 'VERIFIED',
            'approved_at' => now(),
            'approved_by' => $admin->id,
        ]);

        $this->actingAs($admin)
            ->post("/admin/review-retailer/{$retailer->id}", [
                'name' => 'Updated Retailer',
                'email' => 'updated.retailer@example.com',
                'phone' => '9123456789',
                'shop_name' => 'Updated Dairy Mart',
                'shop_address' => 'New Station Road, Purnea, Bihar - 854301',
                'gst_number' => '10abcde1234f1z5',
                'aadhaar_card' => '999988887777',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $retailer->refresh();
        $this->assertSame('Updated Retailer', $retailer->name);
        $this->assertSame('updated.retailer@example.com', $retailer->email);
        $this->assertSame('9123456789', $retailer->phone);
        $this->assertSame('VERIFIED', $retailer->retailerProfile->status);
        $this->assertSame('Updated Dairy Mart', $retailer->retailerProfile->shop_name);
        $this->assertSame('10ABCDE1234F1Z5', $retailer->retailerProfile->gst_number);
        $this->assertSame('999988887777', $retailer->retailerProfile->aadhaar_card);
    }
}
