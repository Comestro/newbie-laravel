<?php

namespace Tests\Feature\Shop;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ComingSoonTest extends TestCase
{
    use RefreshDatabase;

    public function test_coming_soon_page_renders_for_guests(): void
    {
        $response = $this->get('/coming-soon');

        $response->assertStatus(200);
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Shop/ComingSoon')
        );
    }

    public function test_public_preview_route_renders_store_homepage(): void
    {
        $response = $this->get('/public');

        $response->assertStatus(200);
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Shop/Home')
        );
    }
}
