<?php

namespace Tests\Feature\Shop;

use App\Enums\UserRole;
use App\Mail\KycStatusMail;
use App\Mail\KycSubmittedAdminMail;
use App\Models\RetailerProfile;
use App\Models\Setting;
use App\Models\User;
use App\Notifications\KycStatusNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class KycMailTest extends TestCase
{
    use RefreshDatabase;

    public function test_submitting_kyc_queues_email_to_admins(): void
    {
        Mail::fake();
        Notification::fake();

        $admin = User::factory()->create([
            'role' => UserRole::ADMIN,
            'email' => 'admin@example.com',
        ]);
        Setting::setValue('store_email', 'store-owner@example.com');

        $applicant = User::factory()->create([
            'role' => UserRole::USER,
            'email' => 'applicant@example.com',
        ]);

        $this->actingAs($applicant)
            ->post('/apply-to-retailer', [
                'shop_name' => 'Fresh Mart',
                'phone' => '9876543210',
                'line1' => '123 Market Road',
                'city' => 'Mumbai',
                'state' => 'Maharashtra',
                'pincode' => '400001',
                'gst_number' => '27ABCDE1234F1Z5',
                'shop_image' => UploadedFile::fake()->image('shop.jpg'),
                'aadhaar_card' => '123456789012',
                'aadhaar_front' => UploadedFile::fake()->image('front.jpg'),
                'aadhaar_back' => UploadedFile::fake()->image('back.jpg'),
            ])
            ->assertRedirect();

        Mail::assertQueued(KycSubmittedAdminMail::class, function (KycSubmittedAdminMail $mail) use ($admin, $applicant) {
            return $mail->hasTo($admin->email)
                && $mail->applicant->id === $applicant->id
                && $mail->profile->shop_name === 'Fresh Mart';
        });

        Mail::assertQueued(KycSubmittedAdminMail::class, function (KycSubmittedAdminMail $mail) use ($applicant) {
            return $mail->hasTo('store-owner@example.com')
                && $mail->applicant->id === $applicant->id
                && $mail->profile->shop_name === 'Fresh Mart';
        });
    }

    public function test_admin_approving_kyc_queues_verified_email_to_user(): void
    {
        Mail::fake();
        Notification::fake();

        $admin = User::factory()->create(['role' => UserRole::ADMIN]);
        $applicant = User::factory()->create([
            'role' => UserRole::USER,
            'email' => 'retailer@example.com',
        ]);

        RetailerProfile::create([
            'user_id' => $applicant->id,
            'shop_name' => 'Green Valley Dairy',
            'shop_address' => '12 Main St, Pune',
            'status' => 'PENDING',
        ]);

        $this->actingAs($admin)
            ->post("/admin/review-retailer/{$applicant->id}/approve")
            ->assertRedirect();

        Mail::assertQueued(KycStatusMail::class, function (KycStatusMail $mail) use ($applicant) {
            return $mail->hasTo($applicant->email)
                && $mail->status === 'VERIFIED'
                && $mail->shopName === 'Green Valley Dairy';
        });

        Notification::assertSentTo(
            $applicant,
            KycStatusNotification::class,
            function (KycStatusNotification $notification, array $channels) use ($applicant) {
                $data = $notification->toArray($applicant);

                return in_array('database', $channels, true)
                    && in_array('broadcast', $channels, true)
                    && $data['type'] === 'kyc_approved'
                    && $data['status'] === 'VERIFIED'
                    && $data['url'] === '/retailer/dashboard';
            }
        );
    }

    public function test_admin_rejecting_kyc_queues_rejected_email_with_reason_to_user(): void
    {
        Mail::fake();

        $admin = User::factory()->create(['role' => UserRole::ADMIN]);
        $applicant = User::factory()->create([
            'role' => UserRole::USER,
            'email' => 'rejected@example.com',
        ]);

        RetailerProfile::create([
            'user_id' => $applicant->id,
            'shop_name' => 'City Grocers',
            'shop_address' => '45 Station Rd, Delhi',
            'status' => 'PENDING',
        ]);

        $this->actingAs($admin)
            ->post("/admin/review-retailer/{$applicant->id}/reject", [
                'reject_reason' => 'Aadhaar front image is blurry.',
            ])
            ->assertRedirect();

        Mail::assertQueued(KycStatusMail::class, function (KycStatusMail $mail) use ($applicant) {
            return $mail->hasTo($applicant->email)
                && $mail->status === 'REJECTED'
                && $mail->shopName === 'City Grocers'
                && $mail->rejectionReason === 'Aadhaar front image is blurry.';
        });
    }

    public function test_kyc_mailables_render_expected_content(): void
    {
        $applicant = User::factory()->make([
            'name' => 'Rohan Sharma',
            'email' => 'rohan@example.com',
            'phone' => '9876543210',
        ]);

        $profile = new RetailerProfile([
            'shop_name' => 'Sharma Kirana',
            'shop_address' => '10 MG Road, Indore',
            'gst_number' => '23ABCDE1234F1Z5',
            'aadhaar_card' => '123456789012',
        ]);

        $adminHtml = (new KycSubmittedAdminMail($applicant, $profile))->render();
        $this->assertStringContainsString('Rohan Sharma', $adminHtml);
        $this->assertStringContainsString('Sharma Kirana', $adminHtml);
        $this->assertStringContainsString('XXXX-XXXX-9012', $adminHtml);

        $approvedHtml = (new KycStatusMail($applicant, 'VERIFIED', 'Sharma Kirana'))->render();
        $this->assertStringContainsString('KYC Approved', $approvedHtml);
        $this->assertStringContainsString('Sharma Kirana', $approvedHtml);

        $rejectedHtml = (new KycStatusMail($applicant, 'REJECTED', 'Sharma Kirana', 'Blurry document photo.'))->render();
        $this->assertStringContainsString('KYC Rejected', $rejectedHtml);
        $this->assertStringContainsString('Blurry document photo.', $rejectedHtml);
    }
}

