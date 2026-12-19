<?php

namespace Tests\Feature\Shop;

use App\Models\Product;
use App\Models\User;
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

    public function test_homepage_has_dairy_seo_purnea_purnia_canonical_and_local_business_schema(): void
    {
        $this->get('/')
            ->assertOk()
            ->assertSee('Milk &amp; Dairy Products in Purnea, Bihar', false)
            ->assertSee('<link rel="canonical" href="' . route('home') . '">', false)
            ->assertSee('<meta name="robots" content="index, follow">', false)
            ->assertSee('<meta property="og:type" content="website">', false)
            ->assertSee('"@type":"GroceryStore"', false)
            ->assertSee('"name":"Purnea"', false)
            ->assertSee('"name":"Purnia"', false);
    }

    public function test_product_page_has_product_schema_breadcrumbs_and_purnea_seo(): void
    {
        $product = Product::where('status', 'active')->firstOrFail();
        $productUrl = route('product.show', ['product' => $product->slug]);

        $this->get($productUrl)
            ->assertOk()
            ->assertSee($product->name, false)
            ->assertSee('in Purnea', false)
            ->assertDontSee('Purnea (Purnia)', false)
            ->assertSee('<link rel="canonical" href="' . $productUrl . '">', false)
            ->assertSee('<meta property="og:type" content="product">', false)
            ->assertSee('"@type":"Product"', false)
            ->assertSee('"@type":"BreadcrumbList"', false)
            ->assertSee('"priceCurrency":"INR"', false);
    }

    public function test_dairy_landing_pages_render_with_canonical_schemas_and_accurate_water_terminology(): void
    {
        $slugs = [
            'dairy-products-in-purnea',
            'milk-in-purnea',
            'dahi-curd-in-purnea',
            'lassi-in-purnea',
            'paneer-in-purnea',
            'packaged-drinking-water-in-purnea',
        ];

        foreach ($slugs as $slug) {
            $url = route('seo.landing', ['slug' => $slug]);
            $response = $this->get($url)
                ->assertOk()
                ->assertSee('<link rel="canonical" href="' . $url . '">', false)
                ->assertSee('"@type":"CollectionPage"', false)
                ->assertSee('"@type":"BreadcrumbList"', false)
                ->assertSee('"@type":"GroceryStore"', false)
                ->assertSee('Purnea', false)
                ->assertSee('Purnia', false);

            if ($slug === 'packaged-drinking-water-in-purnea') {
                $response->assertDontSee('mineral water', false);
            }
        }
    }

    public function test_category_filter_canonical_points_to_dedicated_landing_page(): void
    {
        $this->get('/?category=milk')
            ->assertOk()
            ->assertSee('<link rel="canonical" href="' . route('seo.landing', ['slug' => 'milk-in-purnea']) . '">', false);
    }

    public function test_purnia_landing_urls_301_redirect_to_canonical_purnea_urls(): void
    {
        $this->get('/milk-in-purnia')
            ->assertStatus(301)
            ->assertRedirect(route('seo.landing', ['slug' => 'milk-in-purnea']));

        $this->get('/dairy-products-in-purnia')
            ->assertStatus(301)
            ->assertRedirect(route('seo.landing', ['slug' => 'dairy-products-in-purnea']));

        $this->get('/paneer-in-purnia')
            ->assertStatus(301)
            ->assertRedirect(route('seo.landing', ['slug' => 'paneer-in-purnea']));
    }

    public function test_sitemap_xml_includes_landing_pages_and_active_products_and_excludes_inactive(): void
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
            ->assertSee(route('seo.landing', ['slug' => 'dairy-products-in-purnea']), false)
            ->assertSee(route('seo.landing', ['slug' => 'milk-in-purnea']), false)
            ->assertSee(route('product.show', ['product' => $activeProduct->slug]), false)
            ->assertDontSee($inactiveProduct->slug, false)
            ->assertDontSee('/admin', false)
            ->assertDontSee('/checkout', false);
    }

    public function test_private_and_auth_pages_have_noindex_meta(): void
    {
        $this->get('/login')->assertOk()->assertSee('<meta name="robots" content="noindex, nofollow">', false);
        $this->get('/register')->assertOk()->assertSee('<meta name="robots" content="noindex, nofollow">', false);

        $admin = User::where('email', 'admin@newbie.com')->firstOrFail();
        $this->actingAs($admin)
            ->get('/admin/dashboard')
            ->assertOk()
            ->assertSee('<meta name="robots" content="noindex, nofollow">', false);

        $this->get('/?search=milk')
            ->assertOk()
            ->assertSee('<meta name="robots" content="noindex, follow">', false);
    }

    public function test_product_seo_reflects_database_updates_and_out_of_stock_status(): void
    {
        $product = Product::where('status', 'active')->firstOrFail();
        $product->variants()->update(['stock' => 0]);
        $variant = $product->variants()->where('status', 'active')->firstOrFail();

        $product->update(['name' => 'Updated Fresh Buffalo Milk']);
        $product->variants()->update(['retail_price' => 95, 'stock' => 0]);

        $this->get(route('product.show', ['product' => $product->slug]))
            ->assertOk()
            ->assertSee('Updated Fresh Buffalo Milk in Purnea', false)
            ->assertDontSee('Purnea (Purnia)', false)
            ->assertSee('"price":95', false)
            ->assertSee('https://schema.org/OutOfStock', false);
    }

    public function test_robots_txt_allows_auth_pages_for_noindex_crawling_and_blocks_private_areas(): void
    {
        $robots = file_get_contents(public_path('robots.txt'));

        $this->assertStringContainsString('Disallow: /admin', $robots);
        $this->assertStringContainsString('Disallow: /checkout', $robots);
        $this->assertStringContainsString('Sitemap: https://newbieservice.com/sitemap.xml', $robots);
        $this->assertStringNotContainsString('Disallow: /login', $robots);
        $this->assertStringNotContainsString('Disallow: /register', $robots);
    }
}
