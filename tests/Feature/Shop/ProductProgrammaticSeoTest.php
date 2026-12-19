<?php

namespace Tests\Feature\Shop;

use App\Models\Category;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Services\LocalSeoService;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProductProgrammaticSeoTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_every_eligible_product_has_unique_title_description_and_canonical_url(): void
    {
        $seo = app(LocalSeoService::class);
        $products = Product::where('status', 'active')
            ->whereHas('variants', fn ($q) => $q->where('status', 'active'))
            ->with(['category.parent', 'variants' => fn ($q) => $q->where('status', 'active')])
            ->get();

        $this->assertGreaterThan(5, $products->count());

        $titles = [];
        $descriptions = [];
        $canonicals = [];

        foreach ($products as $product) {
            $meta = $seo->productSeo($product);

            $this->assertNotEmpty($meta['title']);
            $this->assertNotEmpty($meta['description']);
            $this->assertNotEmpty($meta['h1']);
            $this->assertNotEmpty($meta['keywords']);
            $this->assertStringContainsString('Purnea', $meta['title']);
            $this->assertStringNotContainsString('Purnea (Purnia)', $meta['title']);
            $this->assertStringContainsString('Purnea', $meta['description']);
            $this->assertStringNotContainsString('Purnea (Purnia)', $meta['description']);

            $keywordsText = implode(', ', $meta['keywords']);
            $this->assertStringContainsString('Purnea', $keywordsText);
            $this->assertStringContainsString('Purnia', $keywordsText);

            $titles[] = $meta['title'];
            $descriptions[] = $meta['description'];
            $canonicals[] = $meta['canonical'];
        }

        $this->assertCount($products->count(), array_unique($titles));
        $this->assertCount($products->count(), array_unique($descriptions));
        $this->assertCount($products->count(), array_unique($canonicals));
    }

    public function test_product_aware_keywords_match_category_and_avoid_irrelevant_types(): void
    {
        $seo = app(LocalSeoService::class);

        $milk = Product::where('slug', 'medha-standard-milk-shakti-special')->firstOrFail();
        $milkSeo = $seo->productSeo($milk);
        $milkKeywords = strtolower(implode(' | ', $milkSeo['keywords']));
        $this->assertSame('Medha Standard Milk (Shakti Special) in Purnea', $milkSeo['h1']);
        $this->assertStringContainsString('medha standard milk (shakti special) in purnea', $milkKeywords);
        $this->assertStringContainsString('medha standard milk (shakti special) in purnia', $milkKeywords);
        $this->assertStringNotContainsString('paneer', $milkKeywords);
        $this->assertStringNotContainsString('water', $milkKeywords);

        $dahi = Product::where('slug', 'medha-plain-dahi-cup')->firstOrFail();
        $dahiSeo = $seo->productSeo($dahi);
        $dahiKeywords = strtolower(implode(' | ', $dahiSeo['keywords']));
        $this->assertStringContainsString('dahi', $dahiKeywords);
        $this->assertStringContainsString('curd', $dahiKeywords);
        $this->assertStringNotContainsString('milk', $dahiKeywords);

        $paneer = Product::where('slug', 'medha-fresh-paneer')->firstOrFail();
        $paneerSeo = $seo->productSeo($paneer);
        $paneerKeywords = strtolower(implode(' | ', $paneerSeo['keywords']));
        $this->assertStringContainsString('paneer', $paneerKeywords);
        $this->assertStringNotContainsString('milk', $paneerKeywords);
        $this->assertStringNotContainsString('dahi', $paneerKeywords);

        $water = Product::where('slug', 'bailley-packaged-drinking-water')->firstOrFail();
        $waterSeo = $seo->productSeo($water);
        $waterKeywords = strtolower(implode(' | ', $waterSeo['keywords']));
        $this->assertStringContainsString('drinking water', $waterKeywords);
        $this->assertStringNotContainsString('milk', $waterKeywords);
        $this->assertStringNotContainsString('dahi', $waterKeywords);
        $this->assertStringNotContainsString('paneer', $waterKeywords);
        $this->assertStringNotContainsString('dairy', $waterKeywords);
    }

    public function test_product_updates_automatically_reflect_in_rendered_seo_and_json_ld(): void
    {
        $paneerCategory = Category::where('slug', 'paneer')->firstOrFail();

        $product = Product::create([
            'category_id' => $paneerCategory->id,
            'name' => 'Test Farm Fresh Paneer',
            'slug' => 'test-farm-fresh-paneer',
            'brand' => 'FarmPure',
            'description' => 'Soft malai paneer prepared fresh daily.',
            'status' => 'active',
        ]);

        $variant = ProductVariant::create([
            'product_id' => $product->id,
            'variant_name' => '200g Pack',
            'unit_size' => '200g',
            'sku' => 'TEST-PAN-200',
            'mrp' => 95,
            'retail_price' => 88,
            'bulk_price' => 84,
            'stock' => 15,
            'status' => 'active',
        ]);

        $this->get(route('product.show', ['product' => $product->slug]))
            ->assertOk()
            ->assertSee('Test Farm Fresh Paneer in Purnea', false)
            ->assertDontSee('Purnea (Purnia)', false)
            ->assertSee('<meta name="keywords" content="', false)
            ->assertSee('"name":"FarmPure"', false)
            ->assertSee('"sku":"TEST-PAN-200"', false)
            ->assertSee('"price":88', false)
            ->assertSee('"availability":"https://schema.org/InStock"', false)
            ->assertDontSee('aggregateRating', false);

        // Update product name, brand, description, and mark variant out of stock
        $product->update([
            'name' => 'Test Malai Paneer Special',
            'brand' => 'KosiDairy',
            'description' => 'Updated rich malai paneer pack.',
        ]);
        $variant->update(['stock' => 0, 'retail_price' => 92]);

        $this->get(route('product.show', ['product' => $product->slug]))
            ->assertOk()
            ->assertSee('Test Malai Paneer Special in Purnea', false)
            ->assertDontSee('Purnea (Purnia)', false)
            ->assertSee('Updated rich malai paneer pack.', false)
            ->assertSee('"name":"KosiDairy"', false)
            ->assertSee('"price":92', false)
            ->assertSee('"availability":"https://schema.org/OutOfStock"', false)
            ->assertSee('<meta name="robots" content="index, follow">', false);
    }

    public function test_inactive_and_deleted_products_return_404_and_are_excluded_from_sitemap(): void
    {
        $milkCategory = Category::where('slug', 'milk')->firstOrFail();

        $product = Product::create([
            'category_id' => $milkCategory->id,
            'name' => 'Temporary Special Milk',
            'slug' => 'temporary-special-milk',
            'brand' => 'TestBrand',
            'status' => 'active',
        ]);

        ProductVariant::create([
            'product_id' => $product->id,
            'variant_name' => '500ml',
            'unit_size' => '500ml',
            'sku' => 'TMP-500',
            'mrp' => 30,
            'retail_price' => 28,
            'bulk_price' => 26,
            'stock' => 10,
            'status' => 'active',
        ]);

        $url = route('product.show', ['product' => $product->slug]);
        $this->get($url)->assertOk();
        $this->get('/sitemap.xml')->assertSee($url, false);

        $product->update(['status' => 'inactive']);
        $this->get($url)->assertNotFound();
        $this->get('/sitemap.xml')->assertDontSee($url, false);

        $product->delete();
        $this->get($url)->assertNotFound();
        $this->get('/sitemap.xml')->assertDontSee($url, false);
    }

    public function test_inactive_category_products_return_404_and_are_excluded_from_sitemap(): void
    {
        $inactiveCategory = Category::create([
            'name' => 'Disabled Category',
            'slug' => 'disabled-category',
            'is_active' => false,
        ]);

        $product = Product::create([
            'category_id' => $inactiveCategory->id,
            'name' => 'Hidden Category Milk',
            'slug' => 'hidden-category-milk',
            'brand' => 'TestBrand',
            'status' => 'active',
        ]);

        ProductVariant::create([
            'product_id' => $product->id,
            'variant_name' => '500ml',
            'unit_size' => '500ml',
            'sku' => 'HCM-500',
            'mrp' => 30,
            'retail_price' => 28,
            'bulk_price' => 26,
            'stock' => 10,
            'status' => 'active',
        ]);

        $url = route('product.show', ['product' => $product->slug]);
        $this->get($url)->assertNotFound();
        $this->get('/sitemap.xml')->assertDontSee($url, false);
    }
}
