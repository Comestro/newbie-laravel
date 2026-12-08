<?php

namespace Tests\Feature\Admin;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminCustomerTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_update_customer_profile(): void
    {
        $admin = User::factory()->create(['role' => UserRole::ADMIN]);
        $customer = User::factory()->create([
            'name' => 'Old Name',
            'email' => 'old@example.com',
            'phone' => null,
            'role' => UserRole::USER,
        ]);

        $this->actingAs($admin)
            ->put(route('admin.customers.update', $customer->id), [
                'name' => 'Updated Name',
                'email' => 'UPDATED@example.com',
                'phone' => '9876543210',
            ])
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $customer->refresh();
        $this->assertSame('Updated Name', $customer->name);
        $this->assertSame('updated@example.com', $customer->email);
        $this->assertSame('9876543210', $customer->phone);
    }

    public function test_admin_cannot_update_customer_with_duplicate_email(): void
    {
        $admin = User::factory()->create(['role' => UserRole::ADMIN]);
        User::factory()->create(['email' => 'taken@example.com']);
        $customer = User::factory()->create(['email' => 'mine@example.com']);

        $this->actingAs($admin)
            ->put(route('admin.customers.update', $customer->id), [
                'name' => 'Test User',
                'email' => 'taken@example.com',
                'phone' => '9876543210',
            ])
            ->assertSessionHasErrors('email');
    }

    public function test_non_admin_cannot_update_customer_profile(): void
    {
        $user = User::factory()->create(['role' => UserRole::USER]);
        $customer = User::factory()->create(['name' => 'Target Customer']);

        $this->actingAs($user)
            ->put(route('admin.customers.update', $customer->id), [
                'name' => 'Hacked Name',
                'email' => $customer->email,
            ])
            ->assertStatus(403);

        $this->assertSame('Target Customer', $customer->fresh()->name);
    }
}

