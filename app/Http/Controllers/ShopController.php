<?php

namespace App\Http\Controllers;

use App\Models\Address;
use App\Models\Banner;
use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\RetailerProfile;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ShopController extends Controller
{
    public function index(Request $request): Response
    {
        $selectedCategory = $request->query('category');

        $products = Product::with([
            'category',
            'variants' => function ($query) {
                $query->where('status', 'active')->orderBy('retail_price');
            }
        ])
            ->where('status', 'active')
            ->whereHas('variants', fn($q) => $q->where('status', 'active'))
            ->when($selectedCategory, function ($query, $cat) {
                $query->whereIn('category_id', Category::matchingIdsForFilter((string) $cat));
            })
            ->get()
            ->groupBy(fn($item) => $item->category?->name ?? 'Other');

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

        return Inertia::render('Shop/Home', [
            'groupedProducts' => $products,
            'selectedCategory' => $selectedCategory,
            'categories' => $categories,
            'banners' => $banners,
            'registeredShops' => $registeredShops,
        ]);
    }

    public function catalog(Request $request): Response|\Illuminate\Http\JsonResponse
    {
        $category = $request->query('category');
        $search = $request->query('search');
        $sort = $request->query('sort', 'newest');

        $query = $this->activeVariantSearchQuery($search, $category)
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

        $products = $query->paginate(8)->withQueryString();

        if (!$request->header('X-Inertia') && ($request->wantsJson() || $request->boolean('load_more'))) {
            return response()->json($products);
        }

        $categories = Category::activeOrdered();

        return Inertia::render('Shop/Catalog', [
            'products' => $products,
            'categories' => $categories,
            'filters' => [
                'category' => $category,
                'search' => $search,
                'sort' => $sort,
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

        return Inertia::render('Shop/ProductShow', [
            'product' => $product,
            'relatedProducts' => $relatedProducts,
            'initialVariantId' => $initialVariantId,
        ]);
    }

    public function checkout(Request $request)
    {
        $cart = session('cart', []);
        $itemsTotal = collect($cart)->sum(fn($i) => $i['price'] * $i['quantity']);

        if ($itemsTotal === 0) {
            return redirect()->route('home');
        }

        $addresses = Address::where('user_id', auth()->id())
            ->orderByDesc('is_default')
            ->get();

        return Inertia::render('Shop/Checkout', [
            'addresses' => $addresses,
            'deliveryCharge' => 15,
        ]);
    }

    public function orderSuccess(string $orderNumber): Response
    {
        return Inertia::render('Shop/OrderSuccess', [
            'orderNumber' => $orderNumber,
        ]);
    }
}

