<?php

namespace App\Services;

use App\Models\Category;
use App\Models\Product;
use App\Models\Setting;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class LocalSeoService
{
    /**
     * Canonical local dairy landing page definitions mapped to catalog categories.
     *
     * @return array<string, array<string, mixed>>
     */
    public function landingPages(): array
    {
        return [
            'dairy-products-in-purnea' => [
                'slug' => 'dairy-products-in-purnea',
                'label' => 'Dairy Products',
                'category_slug' => 'dairy',
                'title' => 'Dairy Products in Purnea | Online Dairy Store - Newbie Service',
                'description' => 'Order fresh dairy products online in Purnea, Bihar. Shop milk, dahi, curd, lassi, and fresh paneer from Newbie Service for household and retail delivery.',
                'h1' => 'Fresh Dairy Products in Purnea',
                'subtitle' => 'Online Dairy Store for Milk, Dahi, Curd, Lassi & Paneer in Purnea, Bihar',
                'intro' => 'Newbie Service is a dedicated online dairy store serving households and retail partners in Purnea, Bihar. Browse daily-use milk, fresh dahi and curd, chilled lassi, and fresh paneer with transparent pricing and local delivery.',
                'highlights' => [
                    'Fresh milk, dahi, curd, lassi, and paneer from trusted dairy brands.',
                    'Available for both home customers (B2C) and retail shopkeepers (B2B wholesale).',
                    'Serving Purnea, Bihar directly from our local store.',
                ],
                'faqs' => [
                    [
                        'q' => 'Where can I buy fresh dairy products online in Purnea?',
                        'a' => 'You can order fresh milk, dahi, curd, lassi, and paneer online through Newbie Service for convenient delivery in Purnea, Bihar.',
                    ],
                    [
                        'q' => 'Does Newbie Service supply wholesale dairy products to retailers in Purnia?',
                        'a' => 'Yes. Verified retail partners in Purnea can access wholesale bulk pricing and quick bulk ordering directly from their retailer account.',
                    ],
                ],
            ],
            'milk-in-purnea' => [
                'slug' => 'milk-in-purnea',
                'label' => 'Fresh Milk',
                'category_slug' => 'milk',
                'title' => 'Fresh Milk Online in Purnea | Milk Delivery - Newbie Service',
                'description' => 'Buy fresh milk online in Purnea, Bihar. Shop Medha Shakti Special, Standard Gold, Toned Taaza, Double Toned, and Cow Milk on Newbie Service.',
                'h1' => 'Fresh Milk Online in Purnea',
                'subtitle' => 'Daily Milk Shop & Online Milk Delivery in Purnea, Bihar',
                'intro' => 'Looking to buy fresh milk in Purnea or Purnia? Newbie Service stocks toned milk, double toned milk, full-cream standard milk, cow milk, and special milk packs for daily household use and retail shops across Purnea, Bihar.',
                'highlights' => [
                    'Multiple pack sizes for daily family consumption and bulk retail orders.',
                    'Includes cow milk, toned milk, double toned milk, and standard gold milk.',
                    'Reliable local milk delivery across Purnea.',
                ],
                'faqs' => [
                    [
                        'q' => 'Where to buy fresh milk in Purnea?',
                        'a' => 'You can buy fresh packed milk online on Newbie Service and get it delivered to your home or shop in Purnea, Bihar.',
                    ],
                    [
                        'q' => 'Which milk varieties are available in Purnia on Newbie Service?',
                        'a' => 'Available options include Shakti Special, Standard Milk (Gold), Toned Milk (Taaza), Double Toned Milk, and Cow Milk depending on current stock.',
                    ],
                ],
            ],
            'dahi-curd-in-purnea' => [
                'slug' => 'dahi-curd-in-purnea',
                'label' => 'Dahi & Curd',
                'category_slug' => 'curd-dahi',
                'title' => 'Buy Fresh Dahi & Curd in Purnea | Newbie Service',
                'description' => 'Order fresh dahi and curd online in Purnea, Bihar. Shop plain dahi cups, pouches, family buckets, and mishti doi at Newbie Service.',
                'h1' => 'Fresh Dahi & Curd in Purnea',
                'subtitle' => 'Buy Dahi, Plain Curd & Mishti Doi Online in Purnea',
                'intro' => 'Buy fresh dahi and curd online in Purnea with Newbie Service. Choose from convenient plain dahi cups, daily pouches, family buckets, and sweet mishti doi for homes and retailers.',
                'highlights' => [
                    'Plain dahi cups, pouches, bulk buckets, and mishti doi options.',
                    'Freshly stocked for everyday meals, festivals, and shop counters.',
                    'Direct online ordering and delivery in Purnea, Bihar.',
                ],
                'faqs' => [
                    [
                        'q' => 'Can I order fresh dahi and curd online in Purnea?',
                        'a' => 'Yes, Newbie Service offers plain dahi cups, pouches, buckets, and mishti doi for online ordering and delivery in Purnea.',
                    ],
                ],
            ],
            'lassi-in-purnea' => [
                'slug' => 'lassi-in-purnea',
                'label' => 'Lassi & Beverages',
                'category_slug' => 'lassi-and-beverages',
                'title' => 'Fresh Lassi in Purnea | Dairy Beverages - Newbie Service',
                'description' => 'Buy fresh lassi and dairy beverages online in Purnea, Bihar. Order chilled lassi and flavoured milk packs from Newbie Service.',
                'h1' => 'Fresh Lassi & Dairy Beverages in Purnea',
                'subtitle' => 'Order Lassi Online in Purnea, Bihar',
                'intro' => 'Explore fresh lassi and dairy-based beverages online in Purnea, Bihar. Newbie Service supplies packed lassi and flavoured milk for households, events, and local retail counters.',
                'highlights' => [
                    'Ready-to-serve packed lassi and flavoured milk packs.',
                    'Available in single retail packs and wholesale cartons.',
                    'Fast local delivery across Purnea.',
                ],
                'faqs' => [
                    [
                        'q' => 'Is packed lassi available for home and bulk delivery in Purnea?',
                        'a' => 'Yes, packed lassi and flavoured milk packs can be ordered online in Purnea for both home delivery and wholesale retail supply.',
                    ],
                ],
            ],
            'paneer-in-purnea' => [
                'slug' => 'paneer-in-purnea',
                'label' => 'Fresh Paneer',
                'category_slug' => 'paneer',
                'title' => 'Buy Paneer Online in Purnea | Fresh Paneer - Newbie Service',
                'description' => 'Buy fresh paneer online in Purnea, Bihar. Shop soft, hygienically packed paneer for home cooking and retail supply at Newbie Service.',
                'h1' => 'Fresh Paneer Online in Purnea',
                'subtitle' => 'Order Fresh Packed Paneer in Purnea, Bihar',
                'intro' => 'Order fresh paneer online in Purnea, Bihar from Newbie Service. Ideal for daily home cooking, family gatherings, and wholesale retail supply.',
                'highlights' => [
                    'Hygienically packed fresh paneer in convenient pack sizes.',
                    'Available for retail customers and verified B2B shopkeepers.',
                    'Delivered across Purnea, Bihar.',
                ],
                'faqs' => [
                    [
                        'q' => 'Where can I buy fresh paneer online in Purnea?',
                        'a' => 'You can order fresh packed paneer online through Newbie Service for delivery across Purnea, Bihar.',
                    ],
                ],
            ],
            'packaged-drinking-water-in-purnea' => [
                'slug' => 'packaged-drinking-water-in-purnea',
                'label' => 'Packaged Drinking Water',
                'category_slug' => 'water',
                'title' => 'Packaged Drinking Water in Purnea | Newbie Service',
                'description' => 'Buy packaged drinking water bottles online in Purnea, Bihar. Order sealed packaged drinking water cases for home and retail delivery.',
                'h1' => 'Packaged Drinking Water in Purnea',
                'subtitle' => 'Sealed Packaged Drinking Water Delivery in Purnea, Bihar',
                'intro' => 'Order sealed packaged drinking water online in Purnea, Bihar with Newbie Service. Convenient for homes, offices, events, and retail store restocking.',
                'highlights' => [
                    'Sealed packaged drinking water bottles and bulk packs.',
                    'Reliable supply for households and retail partners in Purnea.',
                    'Easy online ordering with transparent local delivery fees.',
                ],
                'faqs' => [
                    [
                        'q' => 'Can I order packaged drinking water bottles online in Purnea?',
                        'a' => 'Yes, sealed packaged drinking water is available for online ordering and local delivery in Purnea, Bihar on Newbie Service.',
                    ],
                ],
            ],
        ];
    }

    public function getLandingPage(string $slug): ?array
    {
        return $this->landingPages()[$slug] ?? null;
    }

    /**
     * Resolve canonical landing page URL for a category slug when one exists.
     */
    public function categoryLandingUrl(?string $categorySlug): ?string
    {
        if (!$categorySlug) {
            return null;
        }

        foreach ($this->landingPages() as $page) {
            if ($page['category_slug'] === $categorySlug) {
                return route('seo.landing', ['slug' => $page['slug']]);
            }
        }

        return null;
    }

    /**
     * Genuine LocalBusiness / GroceryStore JSON-LD built solely from Settings.
     *
     * @return array<string, mixed>
     */
    public function localBusinessSchema(): array
    {
        $business = Setting::getBusinessConfig();
        $storeName = $business['store_name'] ?: config('app.name', 'Newbie Service');

        $schema = [
            '@context' => 'https://schema.org',
            '@type' => 'GroceryStore',
            'name' => $storeName,
            'url' => route('home'),
            'logo' => asset('logo.png'),
            'image' => asset('logo.png'),
            'areaServed' => [
                [
                    '@type' => 'City',
                    'name' => 'Purnea',
                ],
                [
                    '@type' => 'City',
                    'name' => 'Purnia',
                ],
                [
                    '@type' => 'State',
                    'name' => 'Bihar',
                ],
            ],
            'address' => [
                '@type' => 'PostalAddress',
                'streetAddress' => $business['store_address'] ?? '',
                'addressLocality' => 'Purnea',
                'addressRegion' => 'Bihar',
                'postalCode' => '854301',
                'addressCountry' => 'IN',
            ],
            'geo' => [
                '@type' => 'GeoCoordinates',
                'latitude' => 25.7771,
                'longitude' => 87.4753,
            ],
            'priceRange' => '₹₹',
        ];

        if (!empty($business['store_phone'])) {
            $schema['telephone'] = $business['store_phone'];
        }
        if (!empty($business['store_email'])) {
            $schema['email'] = $business['store_email'];
        }

        return $schema;
    }

    /**
     * @param  array<int, array{name: string, url: string}>  $items
     * @return array<string, mixed>
     */
    public function breadcrumbSchema(array $items): array
    {
        $elements = [];
        foreach (array_values($items) as $index => $item) {
            $elements[] = [
                '@type' => 'ListItem',
                'position' => $index + 1,
                'name' => $item['name'],
                'item' => $item['url'],
            ];
        }

        return [
            '@context' => 'https://schema.org',
            '@type' => 'BreadcrumbList',
            'itemListElement' => $elements,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function homeSeo(?Category $activeCategory = null): array
    {
        $business = Setting::getBusinessConfig();
        $storeName = $business['store_name'] ?: config('app.name', 'Newbie Service');

        if ($activeCategory) {
            $landingUrl = $this->categoryLandingUrl($activeCategory->slug);
            $title = "{$activeCategory->name} in Purnea | {$storeName}";
            $description = "Shop fresh {$activeCategory->name} online in Purnea, Bihar at {$storeName}. Convenient dairy and daily essentials delivery.";
            $canonical = $landingUrl ?: route('home', ['category' => $activeCategory->slug]);
        } else {
            $title = "{$storeName} - Milk & Dairy Products in Purnea, Bihar";
            $description = "Buy fresh milk, dahi, curd, lassi, paneer and dairy products online in Purnea, Bihar. Explore {$storeName} for convenient dairy shopping and delivery.";
            $canonical = route('home');
        }

        return [
            'title' => $title,
            'description' => $description,
            'keywords' => [
                $activeCategory ? "{$activeCategory->name} in Purnea" : 'Dairy Products in Purnea',
                $activeCategory ? "{$activeCategory->name} in Purnia" : 'Dairy Products in Purnia',
                'Dairy Products in Purnea Bihar',
                'Wholesale Dairy Distributor Purnea Bihar',
                'B2B Dairy Supplier Purnea',
                'Fresh Milk in Purnea',
                'Fresh Milk in Purnia',
                'Dahi Curd in Purnea',
                'Paneer in Purnea',
                'Lassi in Purnea',
                'Packaged Drinking Water Purnea',
                'Online Dairy Store Purnia Bihar',
            ],
            'canonical' => $canonical,
            'type' => 'website',
            'image' => asset('logo.png'),
            'schemas' => [
                [
                    '@context' => 'https://schema.org',
                    '@type' => 'WebSite',
                    'name' => $storeName,
                    'url' => route('home'),
                    'potentialAction' => [
                        '@type' => 'SearchAction',
                        'target' => route('home') . '?search={search_term_string}',
                        'query-input' => 'required name=search_term_string',
                    ],
                ],
                $this->localBusinessSchema(),
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function productSeo(Product $product): array
    {
        return app(ProductSeoService::class)->build($product, $this);
    }

    /**
     * @param  array<string, mixed>  $page
     * @param  Collection<int, mixed>  $products
     * @return array<string, mixed>
     */
    public function landingSeo(array $page, Collection $products): array
    {
        $url = route('seo.landing', ['slug' => $page['slug']]);
        $firstImage = asset('logo.png');
        foreach ($products as $variant) {
            if (!empty($variant->image_url)) {
                $firstImage = $variant->image_url;
                break;
            }
        }

        $collectionSchema = [
            '@context' => 'https://schema.org',
            '@type' => 'CollectionPage',
            'name' => $page['h1'],
            'description' => $page['description'],
            'url' => $url,
        ];

        $breadcrumbs = $this->breadcrumbSchema([
            ['name' => 'Home', 'url' => route('home')],
            ['name' => $page['label'], 'url' => $url],
        ]);

        $schemas = [
            $collectionSchema,
            $breadcrumbs,
            $this->localBusinessSchema(),
        ];

        if (!empty($page['faqs']) && is_array($page['faqs'])) {
            $faqEntities = [];
            foreach ($page['faqs'] as $faq) {
                if (!empty($faq['q']) && !empty($faq['a'])) {
                    $faqEntities[] = [
                        '@type' => 'Question',
                        'name' => $faq['q'],
                        'acceptedAnswer' => [
                            '@type' => 'Answer',
                            'text' => $faq['a'],
                        ],
                    ];
                }
            }
            if (!empty($faqEntities)) {
                $schemas[] = [
                    '@context' => 'https://schema.org',
                    '@type' => 'FAQPage',
                    'mainEntity' => $faqEntities,
                ];
            }
        }

        return [
            'title' => $page['title'],
            'description' => $page['description'],
            'keywords' => [
                "{$page['label']} in Purnea",
                "{$page['label']} in Purnia",
                "{$page['label']} in Purnea Bihar",
                "Wholesale {$page['label']} Purnea",
                "Buy {$page['label']} Online Purnea",
                "Buy {$page['label']} Online Purnia",
            ],
            'canonical' => $url,
            'type' => 'website',
            'image' => $firstImage,
            'schemas' => $schemas,
        ];
    }
}

