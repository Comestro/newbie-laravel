<?php

namespace Tests\Feature\Shop;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PrivacyPolicyTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_can_view_privacy_policy_page_for_play_store(): void
    {
        $response = $this->get('/privacy-policy');

        $response->assertStatus(200);
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Shop/StorePolicy')
            ->has('businessConfig.store_name')
            ->has('businessConfig.store_email')
            ->has('businessConfig.store_phone')
        );
    }

    public function test_sitemap_includes_privacy_policy_url(): void
    {
        $response = $this->get('/sitemap.xml');

        $response->assertStatus(200);
        $response->assertSee('/privacy-policy', false);
    }
}

