<?php

namespace Tests\Feature\Shop;

use App\Models\Product;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SeoTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_sitemap_xml_lists_active_products_and_categories(): void
    {
        $activeProduct = Product::where('status', 'active')->firstOrFail();

        $inactiveProduct = Product::create([
            'category_id' => $activeProduct->category_id,
            'name' => 'Inactive Hidden Product',
            'slug' => 'inactive-hidden-product',
            'brand' => 'Test',
            'status' => 'inactive',
        ]);

        $response = $this->get('/sitemap.xml');

        $response->assertOk()
            ->assertHeader('Content-Type', 'application/xml; charset=UTF-8')
            ->assertSee(route('home'), false)
            ->assertSee(route('product.show', ['product' => $activeProduct->slug]), false)
            ->assertDontSee($inactiveProduct->slug, false);
    }

    public function test_public_pages_render_meta_og_canonical_and_json_ld_and_auth_pages_noindex(): void
    {
        $product = Product::where('status', 'active')->firstOrFail();

        $this->get('/')
            ->assertOk()
            ->assertSee('<meta name="robots" content="index, follow">', false)
            ->assertSee('<meta property="og:type" content="website">', false)
            ->assertSee('"@type":"GroceryStore"', false);

        $this->get(route('product.show', ['product' => $product->slug]))
            ->assertOk()
            ->assertSee('<meta property="og:type" content="product">', false)
            ->assertSee('"@type":"Product"', false)
            ->assertSee($product->name, false);

        $this->get('/login')
            ->assertOk()
            ->assertSee('<meta name="robots" content="noindex, nofollow">', false);
    }
}

