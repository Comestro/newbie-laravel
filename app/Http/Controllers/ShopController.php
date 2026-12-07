<?php

namespace App\Http\Controllers;

use App\Models\Address;
use App\Models\Banner;
use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\RetailerProfile;
use App\Models\Setting;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class ShopController extends Controller
{
    public function index(Request $request): Response|\Illuminate\Http\JsonResponse
    {
        $selectedCategory = $request->query('category');
        $search = $request->query('search');
        $sort = $request->query('sort', 'newest');

        $query = $this->activeVariantSearchQuery($search, $selectedCategory)
            ->with(['product.category']);

        switch ($sort) {
            case 'price_low':
                $query->orderBy('retail_price', 'asc');
                break;
            case 'price_high':
                $query->orderBy('retail_price', 'desc');
                break;
            case 'popular':
                $query->orderByDesc('is_default')->latest();
                break;
            case 'newest':
            default:
                $query->latest();
                break;
        }

        $products = $query->paginate(12)->withQueryString();

        if (!$request->header('X-Inertia') && ($request->wantsJson() || $request->boolean('load_more'))) {
            return response()->json($products);
        }

        $categories = Category::activeOrdered();
        $banners = Banner::where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        $registeredShops = RetailerProfile::with('user:id,name,phone,is_active')
            ->where('status', 'VERIFIED')
            ->whereNotNull('shop_image')
            ->where('shop_image', '!=', '')
            ->whereHas('user', fn ($q) => $q->where('is_active', true))
            ->latest('approved_at')
            ->get()
            ->map(function (RetailerProfile $profile) {
                $rawPhone = preg_replace('/\D/', '', (string) ($profile->user?->phone ?? ''));
                $maskedPhone = $rawPhone !== ''
                    ? substr($rawPhone, 0, 5) . str_repeat('*', max(0, strlen($rawPhone) - 5))
                    : null;

                return [
                    'id' => $profile->id,
                    'shop_name' => $profile->shop_name,
                    'shop_address' => $profile->shop_address,
                    'shop_image' => $profile->shop_image,
                    'owner_name' => $profile->user?->name,
                    'phone' => $maskedPhone,
                ];
            })
            ->values();

        $business = Setting::getBusinessConfig();
        $storeName = $business['store_name'] ?: config('app.name', 'Newbie Service');
        $activeCatModel = $selectedCategory
            ? Category::where('slug', $selectedCategory)->first()
            : null;
        $homeTitle = $activeCatModel
            ? "{$activeCatModel->name} - {$storeName}"
            : "{$storeName}: Fresh Dairy & Daily Essentials Delivery";
        $homeDescription = $activeCatModel
            ? "Shop fresh {$activeCatModel->name} online at {$storeName}. Daily delivery for households and wholesale retail partners."
            : "Fresh dairy, milk, paneer, curd & everyday groceries delivered daily by {$storeName} for households and retail partners.";

        return Inertia::render('Shop/Home', [
            'products' => $products,
            'selectedCategory' => $selectedCategory,
            'filters' => [
                'category' => $selectedCategory,
                'search' => $search,
                'sort' => $sort,
            ],
            'categories' => $categories,
            'banners' => $banners,
            'registeredShops' => $registeredShops,
        ])->withViewData([
            'seo' => [
                'title' => $homeTitle,
                'description' => $homeDescription,
                'canonical' => route('home', $selectedCategory ? ['category' => $selectedCategory] : []),
                'type' => 'website',
                'image' => asset('logo.png'),
                'schema' => [
                    '@context' => 'https://schema.org',
                    '@type' => 'GroceryStore',
                    'name' => $storeName,
                    'url' => route('home'),
                    'logo' => asset('logo.png'),
                    'telephone' => $business['store_phone'] ?? null,
                    'email' => $business['store_email'] ?? null,
                    'address' => [
                        '@type' => 'PostalAddress',
                        'streetAddress' => $business['store_address'] ?? '',
                        'addressCountry' => 'IN',
                    ],
                ],
            ],
        ]);
    }

    public function liveSearch(Request $request): \Illuminate\Http\JsonResponse
    {
        $q = trim((string) $request->query('q', ''));
        if ($q === '') {
            return response()->json(['items' => []]);
        }

        $isRetailer = (bool) $request->user()?->isRetailer();

        $variants = $this->activeVariantSearchQuery($q)
            ->with(['product:id,name,slug,brand'])
            ->orderByDesc('is_default')
            ->orderBy('retail_price')
            ->take(8)
            ->get();

        $items = $variants->map(function (ProductVariant $variant) use ($isRetailer) {
            $price = $isRetailer && $variant->bulk_price !== null
                ? (float) $variant->bulk_price
                : (float) $variant->retail_price;
            $slug = $variant->product?->slug ?: $variant->product_id;

            return [
                'id' => $variant->id,
                'product_id' => $variant->product_id,
                'name' => $variant->product?->name ?? '',
                'brand' => $variant->product?->brand ?? '',
                'unit_size' => $variant->unit_size,
                'image_url' => $variant->image_url,
                'price' => $price,
                'mrp' => $variant->mrp !== null ? (float) $variant->mrp : null,
                'stock' => (int) ($variant->stock ?? 0),
                'url' => route('product.show', ['product' => $slug, 'variant' => $variant->id]),
            ];
        })->values();

        return response()->json(['items' => $items]);
    }

    private function activeVariantSearchQuery(?string $search = null, ?string $category = null)
    {
        return ProductVariant::query()
            ->where('status', 'active')
            ->whereHas('product', function ($q) use ($category) {
                $q->where('status', 'active')
                    ->when($category, fn ($pq) => $pq->whereIn('category_id', Category::matchingIdsForFilter((string) $category)));
            })
            ->when($search, function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('unit_size', 'like', '%' . $search . '%')
                        ->orWhere('sku', 'like', '%' . $search . '%')
                        ->orWhereHas('product', function ($pq) use ($search) {
                            $pq->where('name', 'like', '%' . $search . '%')
                                ->orWhere('brand', 'like', '%' . $search . '%')
                                ->orWhere('description', 'like', '%' . $search . '%');
                        });
                });
            });
    }

    public function show(Request $request, Product $product): Response
    {
        abort_unless($product->status === 'active', 404);

        $product->load([
            'category',
            'variants' => function ($q) {
                $q->where('status', 'active')
                    ->orderBy('retail_price')
                    ->with(['images' => fn($iq) => $iq->orderBy('sort_order', 'asc')]);
            },
            'images' => fn($iq) => $iq->orderBy('sort_order', 'asc'),
        ]);

        abort_if($product->variants->isEmpty(), 404);

        $relatedProducts = Product::query()
            ->where('category_id', $product->category_id)
            ->where('id', '!=', $product->id)
            ->where('status', 'active')
            ->whereHas('variants', fn($q) => $q->where('status', 'active'))
            ->with(['category', 'variants' => fn($q) => $q->where('status', 'active')->orderBy('retail_price')])
            ->take(4)
            ->get();

        $initialVariantId = $request->query('variant') ? (int) $request->query('variant') : null;

        $business = Setting::getBusinessConfig();
        $storeName = $business['store_name'] ?: config('app.name', 'Newbie Service');
        $primaryVariant = $product->variants->first();
        $productImage = $primaryVariant?->image_url ?: asset('logo.png');
        $rawDesc = trim(strip_tags((string) ($product->description ?? '')));
        $productDescription = $rawDesc !== ''
            ? Str::limit($rawDesc, 155)
            : "Buy {$product->name} online at best prices on {$storeName}.";

        return Inertia::render('Shop/ProductShow', [
            'product' => $product,
            'relatedProducts' => $relatedProducts,
            'initialVariantId' => $initialVariantId,
        ])->withViewData([
            'seo' => [
                'title' => "{$product->name} - {$storeName}",
                'description' => $productDescription,
                'canonical' => route('product.show', ['product' => $product->slug]),
                'type' => 'product',
                'image' => $productImage,
                'schema' => [
                    '@context' => 'https://schema.org',
                    '@type' => 'Product',
                    'name' => $product->name,
                    'image' => [$productImage],
                    'description' => $productDescription,
                    'sku' => $primaryVariant?->sku,
                    'brand' => [
                        '@type' => 'Brand',
                        'name' => $product->brand ?: $storeName,
                    ],
                    'offers' => [
                        '@type' => 'Offer',
                        'url' => route('product.show', ['product' => $product->slug]),
                        'priceCurrency' => 'INR',
                        'price' => (float) ($primaryVariant?->retail_price ?? 0),
                        'availability' => ((int) ($primaryVariant?->stock ?? 0) > 0)
                            ? 'https://schema.org/InStock'
                            : 'https://schema.org/OutOfStock',
                    ],
                ],
            ],
        ]);
    }

    public function checkout(Request $request)
    {
        $cart = \App\Models\Cart::getFormattedCart(auth()->user());
        $itemsTotal = collect($cart)->sum(fn($i) => $i['price'] * $i['quantity']);

        if ($itemsTotal === 0) {
            return redirect()->route('home');
        }

        $addresses = Address::where('user_id', auth()->id())
            ->orderByDesc('is_default')
            ->get();

        $bestOffer = \App\Models\Offer::bestApplicableOffer($cart, auth()->user());

        return Inertia::render('Shop/Checkout', [
            'addresses' => $addresses,
            'deliveryCharge' => \App\Models\Setting::calculateDeliveryFee((float) $itemsTotal),
            'deliveryConfig' => \App\Models\Setting::getDeliveryConfig(),
            'appliedOffer' => $bestOffer ? [
                'id' => $bestOffer['offer']->id,
                'title' => $bestOffer['offer']->title,
                'description' => $bestOffer['offer']->description,
                'badge_text' => $bestOffer['offer']->badge_text,
                'discount' => $bestOffer['discount'],
            ] : null,
        ]);
    }

    public function orderSuccess(string $orderNumber): Response
    {
        return Inertia::render('Shop/OrderSuccess', [
            'orderNumber' => $orderNumber,
        ]);
    }

    public function sitemap(): \Illuminate\Http\Response
    {
        $urls = [];

        $urls[] = [
            'loc' => route('home'),
            'lastmod' => now()->toAtomString(),
            'changefreq' => 'daily',
            'priority' => '1.0',
        ];

        $categories = Category::where('is_active', true)->orderBy('id')->get(['slug', 'updated_at']);
        foreach ($categories as $category) {
            if (!$category->slug) {
                continue;
            }
            $urls[] = [
                'loc' => route('home', ['category' => $category->slug]),
                'lastmod' => ($category->updated_at ?? now())->toAtomString(),
                'changefreq' => 'daily',
                'priority' => '0.8',
            ];
        }

        $products = Product::where('status', 'active')
            ->whereHas('variants', fn ($q) => $q->where('status', 'active'))
            ->orderBy('id')
            ->get(['slug', 'updated_at']);

        foreach ($products as $product) {
            if (!$product->slug) {
                continue;
            }
            $urls[] = [
                'loc' => route('product.show', ['product' => $product->slug]),
                'lastmod' => ($product->updated_at ?? now())->toAtomString(),
                'changefreq' => 'weekly',
                'priority' => '0.9',
            ];
        }

        $xml = view('sitemap', ['urls' => $urls])->render();

        return response($xml, 200, ['Content-Type' => 'application/xml; charset=UTF-8']);
    }
}

