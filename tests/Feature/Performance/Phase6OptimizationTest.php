<?php

namespace Tests\Feature\Performance;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Jobs\UploadImageToImageKit;
use App\Models\Address;
use App\Models\Category;
use App\Models\Order;
use App\Models\ProductVariant;
use App\Models\Setting;
use App\Models\User;
use App\Services\ImageKitService;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Notifications\Notification as BaseNotification;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class Phase6OptimizationTest extends TestCase
{
    use RefreshDatabase;

    public function test_settings_and_category_caching_avoid_duplicate_queries_and_invalidate_on_update(): void
    {
        Cache::flush();

        Setting::setValue('store_name', 'Newbie Dairy Test');
        Category::create([
            'name' => 'Fresh Milk',
            'slug' => 'fresh-milk',
            'is_active' => true,
            'sort_order' => 1,
        ]);

        // Warm caches
        $this->assertSame('Newbie Dairy Test', Setting::getBusinessConfig()['store_name']);
        $this->assertCount(1, Category::activeOrdered());

        // Subsequent calls should hit cache with 0 queries
        DB::enableQueryLog();
        DB::flushQueryLog();
        $this->assertSame('Newbie Dairy Test', Setting::getBusinessConfig()['store_name']);
        $this->assertCount(1, Category::activeOrdered());
        $this->assertCount(0, DB::getQueryLog());
        DB::disableQueryLog();

        // Updates invalidate caches immediately
        Setting::setValue('store_name', 'Updated Dairy Name');
        Category::create([
            'name' => 'Fresh Curd',
            'slug' => 'fresh-curd',
            'is_active' => true,
            'sort_order' => 2,
        ]);

        $this->assertSame('Updated Dairy Name', Setting::getBusinessConfig()['store_name']);
        $this->assertCount(2, Category::activeOrdered());
    }

    public function test_upload_image_job_preserves_temp_file_on_retry_and_cleans_up_on_success_or_failed(): void
    {
        Storage::fake('local');

        $category = Category::create([
            'name' => 'Paneer',
            'slug' => 'paneer',
            'is_active' => true,
        ]);

        $tempPath = 'temp-uploads/test-retry.jpg';
        Storage::disk('local')->put($tempPath, 'fake-image-bytes');

        $failingKit = $this->createMock(ImageKitService::class);
        $failingKit->method('isConfigured')->willReturn(true);
        $failingKit->method('upload')->willReturn([]);

        $job = new UploadImageToImageKit($tempPath, 'test.jpg', Category::class, $category->id, 'icon', 'categories');

        try {
            $job->handle($failingKit);
            $this->fail('Expected RuntimeException when configured ImageKit returns empty URL.');
        } catch (\RuntimeException) {
            // Temp file must remain for queue retry
            Storage::disk('local')->assertExists($tempPath);
        }

        // Permanent failure cleanup
        $job->failed(new \RuntimeException('Final attempt failed'));
        Storage::disk('local')->assertMissing($tempPath);

        // Successful upload deletes temp file and updates model
        $tempPath2 = 'temp-uploads/test-success.jpg';
        Storage::disk('local')->put($tempPath2, 'fake-image-bytes-2');

        $successKit = $this->createMock(ImageKitService::class);
        $successKit->method('upload')->willReturn([
            'url' => 'https://ik.imagekit.io/demo/categories/test.jpg',
            'file_id' => 'file_123',
            'file_path' => '/categories/test.jpg',
        ]);

        $job2 = new UploadImageToImageKit($tempPath2, 'test.jpg', Category::class, $category->id, 'icon', 'categories');
        $job2->handle($successKit);

        Storage::disk('local')->assertMissing($tempPath2);
        $this->assertSame('https://ik.imagekit.io/demo/categories/test.jpg', $category->fresh()->icon);
    }

    public function test_send_notification_safely_isolates_per_recipient_failures(): void
    {
        $user1 = User::factory()->create();
        $user2 = User::factory()->create();

        $notification = new class extends BaseNotification
        {
            public function via(object $notifiable): array
            {
                return ['database'];
            }

            public function toArray(object $notifiable): array
            {
                return ['title' => 'Test'];
            }
        };

        $callCount = 0;
        Notification::shouldReceive('send')
            ->twice()
            ->andReturnUsing(function () use (&$callCount) {
                $callCount++;
                if ($callCount === 1) {
                    throw new \RuntimeException('Broadcast server unreachable for user1');
                }
            });

        User::sendNotificationSafely([$user1, $user2], $notification);
        $this->assertSame(2, $callCount);
    }

    public function test_seo_robots_meta_and_robots_txt_exclusions(): void
    {
        $user = User::factory()->create(['role' => UserRole::USER->value]);

        $this->actingAs($user)
            ->get('/pay-later')
            ->assertOk()
            ->assertSee('<meta name="robots" content="noindex, nofollow">', false);

        $robotsTxt = file_get_contents(public_path('robots.txt'));
        $this->assertStringContainsString('Disallow: /pay-later', $robotsTxt);
        $this->assertStringContainsString('Disallow: /apply-to-retailer', $robotsTxt);
        $this->assertStringContainsString('Disallow: /kyc-documents', $robotsTxt);
        $this->assertStringContainsString('Disallow: /artisan', $robotsTxt);
    }

    public function test_order_analytics_for_returns_sql_aggregated_series(): void
    {
        $user = User::factory()->create(['role' => UserRole::USER->value]);

        Order::create([
            'order_number' => 'ORD-ANA-1',
            'user_id' => $user->id,
            'role' => UserRole::USER->value,
            'subtotal' => 500,
            'total_amount' => 500,
            'payment_method' => PaymentMethod::COD->value,
            'payment_status' => PaymentStatus::PAID->value,
            'status' => OrderStatus::DELIVERED->value,
            'delivery_name' => 'Test',
            'delivery_phone' => '9999999999',
            'delivery_address' => 'Purnea',
            'delivery_pincode' => '854301',
        ]);

        $analytics = Order::analyticsFor($user->id);
        $this->assertArrayHasKey('charts', $analytics);
        $this->assertArrayHasKey('statusCounts', $analytics);
        $this->assertCount(7, $analytics['charts']['7d']);
        $this->assertCount(30, $analytics['charts']['30d']);
        $this->assertCount(12, $analytics['charts']['12m']);
        $this->assertSame(1, $analytics['statusCounts'][OrderStatus::DELIVERED->value]);
        $this->assertSame(500.0, (float) collect($analytics['charts']['7d'])->sum('revenue'));
    }

    public function test_negative_stock_policy_and_reverb_config_and_protected_dev_routes(): void
    {
        $this->seed(DatabaseSeeder::class);

        $user = User::where('email', 'user@newbie.com')->firstOrFail();
        $admin = User::where('email', 'admin@newbie.com')->firstOrFail();

        $variant = ProductVariant::firstOrFail();
        $variant->update(['stock' => 0]);

        $address = Address::create([
            'user_id' => $user->id,
            'label' => 'Home',
            'line1' => 'Main Road',
            'city' => 'Purnea',
            'state' => 'Bihar',
            'pincode' => '854301',
            'phone' => '9876543210',
        ]);

        // Negative stock checkout allowed
        $this->actingAs($user)
            ->post('/cart/add', ['variant_id' => $variant->id, 'quantity' => 5])
            ->assertRedirect();

        $this->actingAs($user)
            ->post('/checkout', [
                'address_id' => $address->id,
                'payment_method' => PaymentMethod::COD->value,
            ])
            ->assertRedirect();

        $variant->refresh();
        $this->assertSame(-5, (int) $variant->stock);

        // Order cancellation restores stock accurately
        $order = Order::where('user_id', $user->id)->latest('id')->firstOrFail();
        $this->actingAs($admin)
            ->post("/admin/orders/{$order->id}/cancel", [
                'reason' => 'Customer request',
            ])
            ->assertRedirect();

        $this->assertSame(0, (int) $variant->fresh()->stock);

        // Reverb allowed_origins config is array
        $this->assertIsArray(config('reverb.apps.apps.0.allowed_origins'));

        // Protected artisan route remains intact
        $this->actingAs($admin)->get('/artisan')->assertOk();
    }
}
