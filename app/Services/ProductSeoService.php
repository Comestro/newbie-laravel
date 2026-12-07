<?php

namespace App\Services;

use App\Models\Product;
use App\Models\Setting;
use Illuminate\Support\Str;

class ProductSeoService
{
    /**
     * Build complete programmatic local SEO metadata and JSON-LD for a product.
     *
     * @return array<string, mixed>
     */
    public function build(Product $product, LocalSeoService $localSeo): array
    {
        $product->loadMissing([
            'category.parent',
            'variants' => fn ($q) => $q->where('status', 'active')->orderBy('retail_price'),
            'images' => fn ($q) => $q->orderBy('sort_order'),
        ]);

        $business = Setting::getBusinessConfig();
        $storeName = $business['store_name'] ?: config('app.name', 'Newbie Service');

        $typeInfo = $this->resolveProductType($product);
        $qualifiedName = $this->qualifiedProductName($product->name, $typeInfo);
        $keywords = $this->generateKeywords($product, $typeInfo, $qualifiedName);

        $primaryVariant = $product->variants->first();
        $images = $this->collectImages($product);
        $primaryImage = $images[0];
        $productUrl = route('product.show', ['product' => $product->slug]);

        $title = "{$qualifiedName} in Purnea | {$storeName}";
        $description = $this->buildMetaDescription($product, $qualifiedName, $storeName);
        $h1 = "{$qualifiedName} in Purnea";

        $breadcrumbs = [
            ['name' => 'Home', 'url' => route('home')],
        ];
        if ($product->category?->name && ($catUrl = $localSeo->categoryLandingUrl($product->category?->slug))) {
            $breadcrumbs[] = ['name' => $product->category->name, 'url' => $catUrl];
        }
        $breadcrumbs[] = ['name' => $product->name, 'url' => $productUrl];

        $hasAvailableStock = $product->variants->contains(fn ($v) => (int) ($v->stock ?? 0) > 0);
        $rawDesc = $this->cleanText((string) ($product->description ?? ''));

        $productSchema = [
            '@context' => 'https://schema.org',
            '@type' => 'Product',
            'name' => $product->name,
            'image' => $images,
            'description' => $rawDesc !== '' ? $rawDesc : $description,
            'url' => $productUrl,
            'offers' => [
                '@type' => 'Offer',
                'url' => $productUrl,
                'priceCurrency' => 'INR',
                'price' => (float) ($primaryVariant?->retail_price ?? 0),
                'availability' => $hasAvailableStock
                    ? 'https://schema.org/InStock'
                    : 'https://schema.org/OutOfStock',
                'itemCondition' => 'https://schema.org/NewCondition',
                'areaServed' => [
                    ['@type' => 'City', 'name' => 'Purnea'],
                    ['@type' => 'City', 'name' => 'Purnia'],
                ],
            ],
        ];

        if (!empty($product->brand)) {
            $productSchema['brand'] = [
                '@type' => 'Brand',
                'name' => $product->brand,
            ];
        }

        if (!empty($product->category?->name)) {
            $productSchema['category'] = $product->category->name;
        }

        if (!empty($primaryVariant?->sku)) {
            $productSchema['sku'] = $primaryVariant->sku;
        }

        return [
            'title' => $title,
            'description' => $description,
            'h1' => $h1,
            'keywords' => $keywords,
            'product_type' => $typeInfo['type_key'],
            'product_type_label' => $typeInfo['label'],
            'qualified_name' => $qualifiedName,
            'canonical' => $productUrl,
            'type' => 'product',
            'image' => $primaryImage,
            'schemas' => [
                $productSchema,
                $localSeo->breadcrumbSchema($breadcrumbs),
            ],
        ];
    }

    /**
     * Infer accurate product type from category hierarchy, name, and slug.
     *
     * @return array<string, mixed>
     */
    public function resolveProductType(Product $product): array
    {
        $categorySlug = strtolower((string) ($product->category?->slug ?? ''));
        $categoryName = strtolower((string) ($product->category?->name ?? ''));
        $parentSlug = strtolower((string) ($product->category?->parent?->slug ?? ''));
        $parentName = strtolower((string) ($product->category?->parent?->name ?? ''));
        $nameLower = strtolower((string) $product->name);
        $slugLower = strtolower((string) $product->slug);

        $catContext = "{$categorySlug} {$categoryName}";
        $itemContext = "{$nameLower} {$slugLower}";
        $isDairyParent = str_contains($parentSlug, 'dairy') || str_contains($parentName, 'dairy') || str_contains($catContext, 'dairy');

        if (str_contains($catContext, 'water') || str_contains($itemContext, 'water')) {
            return [
                'type_key' => 'water',
                'label' => 'Packaged Drinking Water',
                'primary_noun' => 'Packaged Drinking Water',
                'short_noun' => 'Drinking Water',
                'alt_nouns' => ['Water'],
                'is_dairy' => false,
            ];
        }

        if (str_contains($catContext, 'paneer') || str_contains($itemContext, 'paneer')) {
            return [
                'type_key' => 'paneer',
                'label' => 'Paneer',
                'primary_noun' => 'Paneer',
                'short_noun' => 'Paneer',
                'alt_nouns' => [],
                'is_dairy' => true,
            ];
        }

        if (
            str_contains($catContext, 'curd')
            || str_contains($catContext, 'dahi')
            || str_contains($itemContext, 'dahi')
            || str_contains($itemContext, 'curd')
            || str_contains($itemContext, 'doi')
        ) {
            return [
                'type_key' => 'dahi',
                'label' => 'Dahi & Curd',
                'primary_noun' => 'Dahi',
                'short_noun' => 'Dahi',
                'alt_nouns' => ['Curd'],
                'is_dairy' => true,
            ];
        }

        if (str_contains($itemContext, 'lassi')) {
            return [
                'type_key' => 'lassi',
                'label' => 'Lassi',
                'primary_noun' => 'Lassi',
                'short_noun' => 'Lassi',
                'alt_nouns' => [],
                'is_dairy' => true,
            ];
        }

        if (
            str_contains($catContext, 'lassi')
            || str_contains($catContext, 'beverage')
            || str_contains($itemContext, 'flavour')
            || str_contains($itemContext, 'flavor')
        ) {
            return [
                'type_key' => 'dairy_beverage',
                'label' => 'Dairy Beverage',
                'primary_noun' => 'Flavoured Milk',
                'short_noun' => 'Dairy Beverage',
                'alt_nouns' => ['Dairy Drink'],
                'is_dairy' => true,
            ];
        }

        if (str_contains($catContext, 'milk') || str_contains($itemContext, 'milk')) {
            return [
                'type_key' => 'milk',
                'label' => 'Milk',
                'primary_noun' => 'Milk',
                'short_noun' => 'Milk',
                'alt_nouns' => [],
                'is_dairy' => true,
            ];
        }

        if ($isDairyParent) {
            return [
                'type_key' => 'dairy',
                'label' => 'Dairy Product',
                'primary_noun' => 'Dairy Product',
                'short_noun' => 'Dairy Product',
                'alt_nouns' => [],
                'is_dairy' => true,
            ];
        }

        $fallbackCat = $this->cleanText((string) ($product->category?->name ?? 'Grocery'));

        return [
            'type_key' => 'grocery',
            'label' => $fallbackCat ?: 'Grocery',
            'primary_noun' => $fallbackCat ?: 'Grocery',
            'short_noun' => $fallbackCat ?: 'Grocery',
            'alt_nouns' => [],
            'is_dairy' => false,
        ];
    }

    /**
     * Append the primary product type noun only when not already present in the name.
     */
    public function qualifiedProductName(string $rawName, array $typeInfo): string
    {
        $name = $this->cleanText($rawName);
        $nameLower = strtolower($name);
        $primaryNoun = (string) ($typeInfo['primary_noun'] ?? '');

        if ($primaryNoun === '') {
            return $name;
        }

        $alreadyTyped = match ($typeInfo['type_key']) {
            'milk' => str_contains($nameLower, 'milk'),
            'dahi' => str_contains($nameLower, 'dahi') || str_contains($nameLower, 'curd') || str_contains($nameLower, 'doi'),
            'lassi' => str_contains($nameLower, 'lassi'),
            'dairy_beverage' => str_contains($nameLower, 'milk') || str_contains($nameLower, 'lassi') || str_contains($nameLower, 'beverage'),
            'paneer' => str_contains($nameLower, 'paneer'),
            'water' => str_contains($nameLower, 'water'),
            default => str_contains($nameLower, strtolower($primaryNoun)),
        };

        return $alreadyTyped ? $name : "{$name} {$primaryNoun}";
    }

    /**
     * Generate deduplicated, product-aware local SEO keywords for Purnea & Purnia.
     *
     * @param  array<string, mixed>  $typeInfo
     * @return array<int, string>
     */
    public function generateKeywords(Product $product, array $typeInfo, string $qualifiedName): array
    {
        $name = $this->cleanText((string) $product->name);
        $brand = $this->cleanText((string) ($product->brand ?? ''));
        $shortNoun = (string) ($typeInfo['short_noun'] ?? '');
        $altNouns = $typeInfo['alt_nouns'] ?? [];
        $isDairy = (bool) ($typeInfo['is_dairy'] ?? false);

        $candidates = [
            "{$name} in Purnea",
            "{$name} in Purnia",
            "{$qualifiedName} in Purnea",
            "{$qualifiedName} in Purnia",
            "Buy {$qualifiedName} Online Purnea",
            "Buy {$qualifiedName} Online Purnia",
            "{$qualifiedName} Price in Purnea",
            "{$qualifiedName} Online Price in Purnea",
        ];

        foreach ($altNouns as $altNoun) {
            if (!str_contains(strtolower($name), strtolower($altNoun))) {
                $candidates[] = "{$name} {$altNoun} in Purnea";
                $candidates[] = "Buy {$name} {$altNoun} Online Purnia";
            }
        }

        if ($isDairy) {
            $candidates[] = "{$name} Dairy Product Purnia";
        }

        if ($brand !== '' && $shortNoun !== '') {
            $candidates[] = "{$brand} {$shortNoun} in Purnea";
            $candidates[] = "{$brand} {$shortNoun} Purnia";
        }

        return $this->deduplicateKeywords($candidates, 12);
    }

    /**
     * Build a unique, natural meta description using actual DB fields.
     */
    private function buildMetaDescription(Product $product, string $qualifiedName, string $storeName): string
    {
        $rawDesc = $this->cleanText((string) ($product->description ?? ''));
        $packSizes = $product->variants
            ->pluck('unit_size')
            ->filter()
            ->unique()
            ->take(2)
            ->implode(', ');

        if ($rawDesc !== '') {
            $snippet = Str::limit($rawDesc, 95, '...');
            return "Buy {$qualifiedName} in Purnea, Bihar. {$snippet} Order online at {$storeName}.";
        }

        $packText = $packSizes !== '' ? " ({$packSizes})" : '';

        return "Buy {$qualifiedName}{$packText} in Purnea, Bihar. Explore product details, current price and availability at {$storeName}.";
    }

    /**
     * @return array<int, string>
     */
    private function collectImages(Product $product): array
    {
        $urls = collect();

        foreach ($product->variants as $variant) {
            if (!empty($variant->image_url)) {
                $urls->push($variant->image_url);
            }
        }

        foreach ($product->images as $image) {
            if (!empty($image->image_url)) {
                $urls->push($image->image_url);
            }
        }

        $unique = $urls->filter()->unique()->values()->all();

        return !empty($unique) ? $unique : [asset('logo.png')];
    }

    /**
     * Normalize whitespace and deduplicate case-insensitively.
     *
     * @param  array<int, string>  $keywords
     * @return array<int, string>
     */
    private function deduplicateKeywords(array $keywords, int $limit): array
    {
        $seen = [];
        $result = [];

        foreach ($keywords as $keyword) {
            $clean = $this->cleanText($keyword);
            if ($clean === '') {
                continue;
            }

            $key = strtolower($clean);
            if (isset($seen[$key])) {
                continue;
            }

            $seen[$key] = true;
            $result[] = $clean;

            if (count($result) >= $limit) {
                break;
            }
        }

        return $result;
    }

    private function cleanText(string $value): string
    {
        $plain = strip_tags($value);
        $normalized = preg_replace('/\s+/', ' ', $plain);

        return trim((string) $normalized, " \t\n\r\0\x0B,;|");
    }
}

