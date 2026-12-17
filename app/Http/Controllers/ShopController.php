<?php

namespace App\Http\Controllers;

use App\Models\Address;
use App\Models\Banner;
use App\Models\Cart;
use App\Models\Category;
use App\Models\Offer;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\RetailerProfile;
use App\Models\Setting;
use App\Services\LocalSeoService;
use App\Services\PayLaterService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class ShopController extends Controller
{
    public function __construct(private LocalSeoService $seo) {}

    public function index(Request $request): Response|JsonResponse|RedirectResponse
    {
        if (! app()->runningUnitTests() && $request->routeIs('home') && now('Asia/Kolkata')->lt('2026-12-18 13:40:00')) {
            return redirect()->route('coming-soon');
        }
        $selectedCategory = $request->query('category');
        $search = $request->query('search');
        $sort = $request->query('sort', 'default');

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
                $query->latest()->orderByDesc('id');
                break;
            case 'default':
            default:
                $query->orderBy('id', 'asc');
                break;
        }

        $products = $query->paginate(12)->withQueryString();

        if (! $request->header('X-Inertia') && ($request->wantsJson() || $request->boolean('load_more'))) {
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
                    ? substr($rawPhone, 0, 5).str_repeat('*', max(0, strlen($rawPhone) - 5))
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

        $activeCatModel = $selectedCategory
            ? Category::where('slug', $selectedCategory)->first()
            : null;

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
            'seoMeta' => $this->seo->homeSeo($activeCatModel),
        ])->withViewData([
            'seo' => $this->seo->homeSeo($activeCatModel),
        ]);
    }

    public function liveSearch(Request $request): JsonResponse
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
                    $sub->where('unit_size', 'like', '%'.$search.'%')
                        ->orWhere('sku', 'like', '%'.$search.'%')
                        ->orWhereHas('product', function ($pq) use ($search) {
                            $pq->where('name', 'like', '%'.$search.'%')
                                ->orWhere('brand', 'like', '%'.$search.'%')
                                ->orWhere('description', 'like', '%'.$search.'%');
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
                    ->with(['images' => fn ($iq) => $iq->orderBy('sort_order', 'asc')]);
            },
            'images' => fn ($iq) => $iq->orderBy('sort_order', 'asc'),
        ]);

        abort_if($product->variants->isEmpty(), 404);
        abort_if($product->category && ! $product->category->is_active, 404);

        $relatedProducts = Product::query()
            ->where('category_id', $product->category_id)
            ->where('id', '!=', $product->id)
            ->where('status', 'active')
            ->whereHas('variants', fn ($q) => $q->where('status', 'active'))
            ->with(['category', 'variants' => fn ($q) => $q->where('status', 'active')->orderBy('retail_price')])
            ->take(4)
            ->get();

        $initialVariantId = $request->query('variant') ? (int) $request->query('variant') : null;

        return Inertia::render('Shop/ProductShow', [
            'product' => $product,
            'relatedProducts' => $relatedProducts,
            'initialVariantId' => $initialVariantId,
            'categoryLandingUrl' => $this->seo->categoryLandingUrl($product->category?->slug),
            'seoMeta' => $this->seo->productSeo($product),
        ])->withViewData([
            'seo' => $this->seo->productSeo($product),
        ]);
    }

    public function checkout(Request $request)
    {
        $cart = Cart::getFormattedCart(auth()->user());
        $itemsTotal = collect($cart)->sum(fn ($i) => $i['price'] * $i['quantity']);

        if ($itemsTotal === 0) {
            return redirect()->route('home');
        }

        $addresses = Address::where('user_id', auth()->id())
            ->orderByDesc('is_default')
            ->get();

        $bestOffer = Offer::bestApplicableOffer($cart, auth()->user());

        return Inertia::render('Shop/Checkout', [
            'addresses' => $addresses,
            'deliveryCharge' => Setting::calculateDeliveryFee((float) $itemsTotal),
            'deliveryConfig' => Setting::getDeliveryConfig(),
            'payLaterSummary' => app(PayLaterService::class)->getSummary(auth()->user()),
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
        $order = Order::where('order_number', $orderNumber)
            ->where('user_id', Auth::id())
            ->firstOrFail();

        return Inertia::render('Shop/OrderSuccess', [
            'orderNumber' => $order->order_number,
        ]);
    }

    public function dairyLanding(string $slug): Response|RedirectResponse
    {
        if (str_ends_with($slug, '-in-purnia')) {
            $canonicalSlug = Str::replaceLast('-in-purnia', '-in-purnea', $slug);
            if ($this->seo->getLandingPage($canonicalSlug)) {
                return redirect()->route('seo.landing', ['slug' => $canonicalSlug], 301);
            }
        }

        $page = $this->seo->getLandingPage($slug);
        abort_if(! $page, 404);

        $products = $this->activeVariantSearchQuery(null, $page['category_slug'])
            ->with(['product.category'])
            ->orderByDesc('is_default')
            ->latest()
            ->get();

        $relatedPages = collect($this->seo->landingPages())
            ->reject(fn ($item) => $item['slug'] === $slug)
            ->map(fn ($item) => [
                'slug' => $item['slug'],
                'label' => $item['label'],
                'href' => route('seo.landing', ['slug' => $item['slug']]),
            ])
            ->values();

        $seoMeta = $this->seo->landingSeo($page, $products);

        return Inertia::render('Shop/DairyLanding', [
            'page' => $page,
            'products' => $products,
            'relatedPages' => $relatedPages,
            'seoMeta' => $seoMeta,
        ])->withViewData([
            'seo' => $seoMeta,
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

        $urls[] = [
            'loc' => route('privacy-policy'),
            'lastmod' => now()->toAtomString(),
            'changefreq' => 'monthly',
            'priority' => '0.4',
        ];

        foreach ($this->seo->landingPages() as $landing) {
            $urls[] = [
                'loc' => route('seo.landing', ['slug' => $landing['slug']]),
                'lastmod' => now()->toAtomString(),
                'changefreq' => 'daily',
                'priority' => '0.9',
            ];
        }

        $categories = Category::where('is_active', true)->orderBy('id')->get(['slug', 'updated_at']);
        foreach ($categories as $category) {
            if (! $category->slug || $this->seo->categoryLandingUrl($category->slug) !== null) {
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
            ->whereHas('category', fn ($q) => $q->where('is_active', true))
            ->whereHas('variants', fn ($q) => $q->where('status', 'active'))
            ->orderBy('id')
            ->get(['slug', 'updated_at']);

        foreach ($products as $product) {
            if (! $product->slug) {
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

    public function privacyPolicy(): Response
    {
        $business = Setting::getBusinessConfig();
        $storeName = $business['store_name'] ?? 'Newbie Service';
        $canonical = route('privacy-policy');

        return Inertia::render('Shop/StorePolicy')->withViewData([
            'seo' => [
                'title' => "Privacy Policy | {$storeName}",
                'description' => "Read the Privacy Policy of {$storeName} covering data collection, Razorpay payments, account security, and data deletion requests.",
                'canonical' => $canonical,
                'robots' => 'index, follow',
            ],
        ]);
    }

    public function comingSoon(): Response
    {
        $business = Setting::getBusinessConfig();
        $storeName = $business['store_name'] ?? 'Newbie Service';

        return Inertia::render('Shop/ComingSoon')->withViewData([
            'seo' => [
                'title' => "Launching Soon | {$storeName}",
                'description' => "{$storeName} is launching soon! Fresh dairy and daily essentials delivered to your doorstep.",
                'canonical' => route('coming-soon'),
                'robots' => 'noindex, follow',
            ],
        ]);
    }
}
