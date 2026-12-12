<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\QuickUpdateProductRequest;
use App\Models\Category;
use App\Models\CoinSetting;
use App\Models\CoinTransaction;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\ProductVariant;
use App\Models\RetailerProfile;
use App\Services\ImageKitService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class AdminProductController extends Controller
{
    public function index(Request $request): Response
    {
        $search = $request->query('search');
        $categoryId = $request->query('category_id');
        $status = $request->query('status'); // 'active', 'draft'

        $products = Product::query()
            ->with(['category', 'variants' => fn ($q) => $q->orderBy('retail_price', 'asc')])
            ->withCount('variants')
            ->when($search, function ($query, $search) {
                $query->where(function ($q) use ($search) {
                    $q->where('name', 'like', "%{$search}%")
                        ->orWhere('brand', 'like', "%{$search}%")
                        ->orWhereHas('variants', fn ($vq) => $vq->where('sku', 'like', "%{$search}%"));
                });
            })
            ->when($categoryId, function ($query, $categoryId) {
                $query->where('category_id', $categoryId);
            })
            ->when($status !== null && $status !== '', function ($query) use ($status) {
                if ($status === 'active') {
                    $query->where('status', 'active');
                } elseif ($status === 'inactive' || $status === 'draft') {
                    $query->where('status', 'inactive');
                }
            })
            ->latest('id')
            ->paginate(15)
            ->withQueryString();

        $categories = Category::activeOrdered();
        $coinSettings = CoinSetting::current();

        $retailerOptions = RetailerProfile::query()
            ->with('user')
            ->orderBy('shop_name')
            ->get()
            ->map(fn (RetailerProfile $profile): array => [
                'id' => $profile->id,
                'shop_name' => $profile->shop_name,
                'owner_name' => $profile->user?->name,
                'phone' => $profile->phone ?: $profile->user?->phone,
                'coin_balance' => (int) $profile->coin_balance,
                'current_balance' => round((float) $profile->current_balance, 2),
                'status' => $profile->status,
            ]);

        $recentCoinTransactions = CoinTransaction::query()
            ->with(['retailerProfile', 'creator'])
            ->latest('id')
            ->limit(15)
            ->get()
            ->map(fn (CoinTransaction $tx): array => [
                'id' => $tx->id,
                'shop_name' => $tx->retailerProfile?->shop_name ?? 'Retailer',
                'retailer_profile_id' => $tx->retailer_profile_id,
                'type' => $tx->type->value,
                'coins' => (int) $tx->coins,
                'balance_after' => (int) $tx->balance_after,
                'description' => $tx->description,
                'created_by_name' => $tx->creator?->name,
                'created_at' => $tx->created_at?->toISOString(),
            ]);

        return Inertia::render('Admin/Products/Index', [
            'products' => $products,
            'categories' => $categories,
            'coinSettings' => [
                'coins_per_amount' => (int) $coinSettings->coins_per_amount,
                'amount_step' => (float) $coinSettings->amount_step,
                'cash_bonus_multiplier' => (float) $coinSettings->cash_bonus_multiplier,
                'milestone_amount' => $coinSettings->milestone_amount !== null ? (float) $coinSettings->milestone_amount : '',
                'milestone_bonus_coins' => (int) $coinSettings->milestone_bonus_coins,
                'coin_value_in_inr' => (float) $coinSettings->coin_value_in_inr,
                'is_active' => (bool) $coinSettings->is_active,
            ],
            'retailerOptions' => $retailerOptions,
            'recentCoinTransactions' => $recentCoinTransactions,
            'filters' => [
                'search' => $search,
                'category_id' => $categoryId,
                'status' => $status,
            ],
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Admin/Products/Form', [
            'product' => null,
            'categories' => Category::activeOrdered(),
        ]);
    }

    protected function variantValidationMessages(): array
    {
        return [
            'name.required' => 'Product name is required.',
            'brand.required' => 'Brand name is required.',
            'category_id.required' => 'Please select a category.',
            'variants.required' => 'At least one variant is required.',
            'variants.min' => 'At least one variant is required.',
            'variants.*.unit_size.required' => 'Size / unit is required.',
            'variants.*.mrp.required' => 'MRP is required.',
            'variants.*.mrp.numeric' => 'MRP must be a valid number.',
            'variants.*.mrp.min' => 'MRP cannot be negative.',
            'variants.*.retail_price.required' => 'Retail price is required.',
            'variants.*.retail_price.numeric' => 'Retail price must be a valid number.',
            'variants.*.retail_price.min' => 'Retail price cannot be negative.',
            'variants.*.bulk_price.required' => 'Bulk price is required.',
            'variants.*.bulk_price.numeric' => 'Bulk price must be a valid number.',
            'variants.*.bulk_price.min' => 'Bulk price cannot be negative.',
            'variants.*.min_bulk_qty.integer' => 'Min bulk qty must be an integer.',
            'variants.*.min_bulk_qty.min' => 'Min bulk qty must be at least 1.',
            'variants.*.stock.required' => 'Stock quantity is required.',
            'variants.*.stock.integer' => 'Stock must be an integer.',
            'variants.*.stock.min' => 'Stock cannot be negative.',
            'variants.*.sku.max' => 'SKU code must not exceed 100 characters.',
            'variants.*.image_files.array' => 'Variant images must be an array of files.',
            'variants.*.image_files.*.image' => 'Each variant image must be a valid image file (jpeg, png, webp, gif, svg).',
            'variants.*.image_files.*.max' => 'Each variant image must not exceed 10MB.',
            'variants.*.image_file.image' => 'Variant image must be a valid image file (jpeg, png, webp, gif, svg).',
            'variants.*.image_file.max' => 'Variant image must not exceed 10MB.',
        ];
    }

    protected function generateUniqueSlug(string $name, ?int $ignoreId = null): string
    {
        $baseSlug = Str::slug($name) ?: 'product';
        $slug = $baseSlug;
        $count = 1;

        while (Product::where('slug', $slug)->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))->exists()) {
            $slug = "{$baseSlug}-{$count}";
            $count++;
        }

        return $slug;
    }

    protected function generateUniqueSku(string $productName, string $unitSize, ?int $ignoreId = null): string
    {
        $baseSku = strtoupper(Str::slug($productName.'-'.$unitSize)) ?: 'SKU';
        $sku = $baseSku;
        $count = 1;

        while (ProductVariant::where('sku', $sku)->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))->exists()) {
            $sku = "{$baseSku}-{$count}";
            $count++;
        }

        return $sku;
    }

    private function sanitizeDetails(?array $details): ?array
    {
        if (empty($details)) {
            return null;
        }

        $cleaned = [];
        foreach ($details as $row) {
            $key = trim((string) ($row['key'] ?? ''));
            $value = trim((string) ($row['value'] ?? ''));
            if ($key !== '' && $value !== '') {
                $cleaned[] = [
                    'key' => $key,
                    'value' => $value,
                ];
            }
        }

        return count($cleaned) > 0 ? $cleaned : null;
    }

    public function store(Request $request, ImageKitService $imageKitService): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'brand' => 'required|string|max:255',
            'category_id' => 'required|exists:categories,id',
            'description' => 'nullable|string',
            'details' => 'nullable|array',
            'details.*.key' => 'nullable|string|max:120',
            'details.*.value' => 'nullable|string|max:5000',
            'status' => 'nullable|string|in:active,inactive',
            'is_active' => 'nullable|boolean',
            'variants' => 'required|array|min:1',
            'variants.*.status' => 'nullable|string|in:active,inactive',
            'variants.*.is_active' => 'nullable|boolean',
            'variants.*.unit_size' => 'required|string|max:100',
            'variants.*.mrp' => 'required|numeric|min:0',
            'variants.*.retail_price' => 'required|numeric|min:0',
            'variants.*.bulk_price' => 'required|numeric|min:0',
            'variants.*.min_bulk_qty' => 'nullable|integer|min:1',
            'variants.*.stock' => 'required|integer|min:0',
            'variants.*.sku' => 'nullable|string|max:100',
            'variants.*.image_files' => 'nullable|array',
            'variants.*.image_files.*' => 'image|max:10240',
            'variants.*.image_file' => 'nullable|image|max:10240',
            'variants.*.image_url' => 'nullable|string|max:500',
            'variants.*.cover_image_id' => 'nullable|integer',
            'variants.*.cover_new_file_id' => 'nullable|string',
        ], $this->variantValidationMessages());

        DB::transaction(function () use ($validated, $request, $imageKitService) {
            $productStatus = $validated['status'] ?? ($request->has('is_active') ? ($request->boolean('is_active') ? 'active' : 'inactive') : 'active');
            $product = Product::create([
                'name' => $validated['name'],
                'slug' => $this->generateUniqueSlug($validated['name']),
                'description' => $validated['description'] ?? null,
                'details' => $this->sanitizeDetails($validated['details'] ?? null),
                'brand' => $validated['brand'],
                'category_id' => $validated['category_id'],
                'status' => $productStatus,
            ]);

            foreach ($validated['variants'] as $index => $variantData) {
                $retailPrice = (float) $variantData['retail_price'];
                $mrp = isset($variantData['mrp']) && $variantData['mrp'] !== ''
                    ? (float) $variantData['mrp']
                    : null;
                $bulkPrice = isset($variantData['bulk_price']) && $variantData['bulk_price'] !== ''
                    ? (float) $variantData['bulk_price']
                    : $retailPrice;

                $variantStatus = $variantData['status'] ?? (isset($variantData['is_active']) ? ($variantData['is_active'] ? 'active' : 'inactive') : 'active');
                $variant = ProductVariant::create([
                    'product_id' => $product->id,
                    'variant_name' => $product->name.' - '.$variantData['unit_size'],
                    'unit_size' => $variantData['unit_size'],
                    'mrp' => $mrp,
                    'retail_price' => $retailPrice,
                    'bulk_price' => $bulkPrice,
                    'min_bulk_qty' => ! empty($variantData['min_bulk_qty']) ? (int) $variantData['min_bulk_qty'] : 10,
                    'stock' => (int) $variantData['stock'],
                    'sku' => ! empty($variantData['sku'])
                        ? strtoupper($variantData['sku'])
                        : $this->generateUniqueSku($product->name, $variantData['unit_size']),
                    'image_url' => $variantData['image_url'] ?? null,
                    'is_default' => $index === 0,
                    'status' => $variantStatus,
                ]);

                // Collect uploaded image files
                $uploadedFiles = [];
                if ($request->hasFile("variants.{$index}.image_files")) {
                    $rawFiles = $request->file("variants.{$index}.image_files");
                    $uploadedFiles = is_array($rawFiles) ? $rawFiles : [$rawFiles];
                } elseif ($request->hasFile("variants.{$index}.image_file")) {
                    $uploadedFiles = [$request->file("variants.{$index}.image_file")];
                }

                foreach ($uploadedFiles as $imgIdx => $file) {
                    if (! $file) {
                        continue;
                    }

                    $productImage = ProductImage::create([
                        'product_id' => $product->id,
                        'product_variant_id' => $variant->id,
                        'url' => '',
                        'alt_text' => $variant->variant_name,
                        'is_primary' => ($imgIdx === 0),
                        'sort_order' => $imgIdx,
                    ]);

                    $imageKitService->queueUpload($file, ProductImage::class, $productImage->id, 'url', '/products');
                }
            }
        });

        return redirect()->route('admin.products.index')->with('success', 'Product created successfully.');
    }

    public function edit(Product $product): Response
    {
        $product->load([
            'category:id,name',
            'variants' => fn ($q) => $q->orderBy('id', 'asc')->with(['images' => fn ($iq) => $iq->orderByRaw('is_primary DESC, sort_order ASC')]),
            'images' => fn ($iq) => $iq->orderBy('sort_order', 'asc'),
        ]);

        return Inertia::render('Admin/Products/Form', [
            'product' => $product,
            'categories' => Category::activeOrdered(),
        ]);
    }

    public function update(Request $request, Product $product, ImageKitService $imageKitService): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'brand' => 'required|string|max:255',
            'category_id' => 'required|exists:categories,id',
            'description' => 'nullable|string',
            'details' => 'nullable|array',
            'details.*.key' => 'nullable|string|max:120',
            'details.*.value' => 'nullable|string|max:5000',
            'status' => 'nullable|string|in:active,inactive',
            'is_active' => 'nullable|boolean',
            'variants' => 'required|array|min:1',
            'variants.*.id' => 'nullable|exists:product_variants,id',
            'variants.*.status' => 'nullable|string|in:active,inactive',
            'variants.*.is_active' => 'nullable|boolean',
            'variants.*.unit_size' => 'required|string|max:100',
            'variants.*.mrp' => 'required|numeric|min:0',
            'variants.*.retail_price' => 'required|numeric|min:0',
            'variants.*.bulk_price' => 'required|numeric|min:0',
            'variants.*.min_bulk_qty' => 'nullable|integer|min:1',
            'variants.*.stock' => 'required|integer|min:0',
            'variants.*.sku' => 'nullable|string|max:100',
            'variants.*.image_files' => 'nullable|array',
            'variants.*.image_files.*' => 'image|max:10240',
            'variants.*.image_file' => 'nullable|image|max:10240',
            'variants.*.image_url' => 'nullable|string|max:500',
            'variants.*.cover_image_id' => 'nullable|integer',
            'variants.*.cover_new_file_id' => 'nullable|string',
            'deleted_variant_ids' => 'nullable|array',
            'deleted_variant_ids.*' => 'exists:product_variants,id',
            'deleted_image_ids' => 'nullable|array',
            'deleted_image_ids.*' => 'exists:product_images,id',
        ], $this->variantValidationMessages());

        DB::transaction(function () use ($validated, $request, $product, $imageKitService) {
            $productStatus = $validated['status'] ?? ($request->has('is_active') ? ($request->boolean('is_active') ? 'active' : 'inactive') : $product->status);
            $product->update([
                'name' => $validated['name'],
                'slug' => $this->generateUniqueSlug($validated['name'], $product->id),
                'description' => $validated['description'] ?? null,
                'details' => $this->sanitizeDetails($validated['details'] ?? null),
                'brand' => $validated['brand'],
                'category_id' => $validated['category_id'],
                'status' => $productStatus,
            ]);

            // 1. Delete requested individual images
            if (! empty($validated['deleted_image_ids'])) {
                $imagesToDelete = ProductImage::whereIn('id', $validated['deleted_image_ids'])
                    ->where('product_id', $product->id)
                    ->get();

                foreach ($imagesToDelete as $delImg) {
                    $imageKitService->delete($delImg->file_id, $delImg->file_path);
                    $delImg->delete();
                }
            }

            // 2. Delete deleted variants and their images
            if (! empty($validated['deleted_variant_ids'])) {
                $deletedVariants = ProductVariant::whereIn('id', $validated['deleted_variant_ids'])
                    ->where('product_id', $product->id)
                    ->get();

                foreach ($deletedVariants as $deletedVariant) {
                    $images = ProductImage::where('product_variant_id', $deletedVariant->id)->get();
                    foreach ($images as $img) {
                        $imageKitService->delete($img->file_id, $img->file_path);
                        $img->delete();
                    }
                    $deletedVariant->delete();
                }
            }

            // 3. Process each variant
            foreach ($validated['variants'] as $index => $variantData) {
                $retailPrice = (float) $variantData['retail_price'];
                $mrp = isset($variantData['mrp']) && $variantData['mrp'] !== ''
                    ? (float) $variantData['mrp']
                    : null;
                $bulkPrice = isset($variantData['bulk_price']) && $variantData['bulk_price'] !== ''
                    ? (float) $variantData['bulk_price']
                    : $retailPrice;
                $existingVariant = ! empty($variantData['id'])
                    ? ProductVariant::where('id', $variantData['id'])->where('product_id', $product->id)->first()
                    : null;

                $sku = ! empty($variantData['sku'])
                    ? strtoupper($variantData['sku'])
                    : ($existingVariant?->sku ?? $this->generateUniqueSku($product->name, $variantData['unit_size'], $existingVariant?->id));

                $variantStatus = $variantData['status'] ?? (isset($variantData['is_active']) ? ($variantData['is_active'] ? 'active' : 'inactive') : null);

                if ($existingVariant) {
                    $updateFields = [
                        'variant_name' => $product->name.' - '.$variantData['unit_size'],
                        'unit_size' => $variantData['unit_size'],
                        'mrp' => $mrp,
                        'retail_price' => $retailPrice,
                        'bulk_price' => $bulkPrice,
                        'min_bulk_qty' => ! empty($variantData['min_bulk_qty']) ? (int) $variantData['min_bulk_qty'] : 10,
                        'stock' => (int) $variantData['stock'],
                        'sku' => $sku,
                    ];
                    if ($variantStatus !== null) {
                        $updateFields['status'] = $variantStatus;
                    }
                    $existingVariant->update($updateFields);
                    $targetVariant = $existingVariant;
                } else {
                    $targetVariant = ProductVariant::create([
                        'product_id' => $product->id,
                        'variant_name' => $product->name.' - '.$variantData['unit_size'],
                        'unit_size' => $variantData['unit_size'],
                        'mrp' => $mrp,
                        'retail_price' => $retailPrice,
                        'bulk_price' => $bulkPrice,
                        'min_bulk_qty' => ! empty($variantData['min_bulk_qty']) ? (int) $variantData['min_bulk_qty'] : 10,
                        'stock' => (int) $variantData['stock'],
                        'sku' => $sku,
                        'image_url' => null,
                        'is_default' => $index === 0,
                        'status' => $variantStatus ?? 'active',
                    ]);
                }

                // Collect uploaded image files
                $uploadedFiles = [];
                if ($request->hasFile("variants.{$index}.image_files")) {
                    $rawFiles = $request->file("variants.{$index}.image_files");
                    $uploadedFiles = is_array($rawFiles) ? $rawFiles : [$rawFiles];
                } elseif ($request->hasFile("variants.{$index}.image_file")) {
                    $uploadedFiles = [$request->file("variants.{$index}.image_file")];
                }

                // Handle existing cover image selection if specified
                $hasExplicitExistingCover = ! empty($variantData['cover_image_id']);
                if ($hasExplicitExistingCover) {
                    ProductImage::where('product_variant_id', $targetVariant->id)
                        ->update(['is_primary' => false]);

                    $coverImg = ProductImage::where('id', $variantData['cover_image_id'])
                        ->where('product_variant_id', $targetVariant->id)
                        ->first();

                    if ($coverImg) {
                        $coverImg->update(['is_primary' => true, 'sort_order' => 0]);
                        $targetVariant->update(['image_url' => $coverImg->url]);
                    }
                }

                $currentSortOrder = ProductImage::where('product_variant_id', $targetVariant->id)->max('sort_order') ?? 0;

                foreach ($uploadedFiles as $fIdx => $file) {
                    if (! $file) {
                        continue;
                    }
                    $currentSortOrder++;
                    $isNewCover = ! $hasExplicitExistingCover && ($fIdx === 0 && (! empty($variantData['cover_new_file_id']) || $targetVariant->image_url === null));

                    $newProductImage = ProductImage::create([
                        'product_id' => $product->id,
                        'product_variant_id' => $targetVariant->id,
                        'url' => '',
                        'alt_text' => $targetVariant->variant_name,
                        'is_primary' => $isNewCover,
                        'sort_order' => $isNewCover ? 0 : $currentSortOrder,
                    ]);

                    if ($isNewCover) {
                        ProductImage::where('product_variant_id', $targetVariant->id)
                            ->where('id', '!=', $newProductImage->id)
                            ->update(['is_primary' => false]);
                    }

                    $imageKitService->queueUpload($file, ProductImage::class, $newProductImage->id, 'url', '/products');
                }

                // Sync cover image and image_url for variant
                $coverImg = ProductImage::where('product_variant_id', $targetVariant->id)
                    ->where('is_primary', true)
                    ->first();

                if (! $coverImg) {
                    $coverImg = ProductImage::where('product_variant_id', $targetVariant->id)
                        ->orderBy('sort_order', 'asc')
                        ->first();
                    if ($coverImg) {
                        $coverImg->update(['is_primary' => true]);
                    }
                }

                $targetVariant->update([
                    'image_url' => $coverImg?->url,
                ]);
            }
        });

        return redirect()->route('admin.products.index')->with('success', 'Product updated successfully.');
    }

    public function toggleActive(Product $product): RedirectResponse
    {
        $newStatus = $product->status === 'active' ? 'inactive' : 'active';
        $product->update(['status' => $newStatus]);

        return back()->with('success', "Product status changed to {$newStatus}.");
    }

    public function addQty(Request $request, Product $product): RedirectResponse
    {
        $validated = $request->validate([
            'quantities' => 'required|array',
            'quantities.*' => 'nullable|integer|min:0|max:100000',
        ]);

        $totalAdded = 0;

        DB::transaction(function () use ($validated, $product, &$totalAdded) {
            foreach ($validated['quantities'] as $variantId => $qty) {
                $add = (int) ($qty ?? 0);
                if ($add <= 0) {
                    continue;
                }

                $updated = ProductVariant::where('id', $variantId)
                    ->where('product_id', $product->id)
                    ->increment('stock', $add);

                if ($updated) {
                    $totalAdded += $add;
                }
            }
        });

        if ($totalAdded === 0) {
            return back()->with('error', 'Please enter at least 1 quantity to add.');
        }

        return back()->with('success', "Added {$totalAdded} units to {$product->name} stock.");
    }

    public function destroy(Product $product, ImageKitService $imageKitService): RedirectResponse
    {
        DB::transaction(function () use ($product, $imageKitService) {
            $images = ProductImage::where('product_id', $product->id)->get();
            foreach ($images as $img) {
                $imageKitService->delete($img->file_id, $img->file_path);
                $img->delete();
            }

            $product->variants()->delete();
            $product->delete();
        });

        return redirect()->route('admin.products.index')->with('success', 'Product deleted successfully.');
    }

    public function quickUpdate(QuickUpdateProductRequest $request, Product $product): RedirectResponse
    {
        $validated = $request->validated();

        DB::transaction(function () use ($product, $validated): void {
            $isActive = (bool) $validated['is_active'];
            $price = round((float) $validated['price'], 2);
            $defaultMinQty = max(1, (int) $validated['default_min_qty']);

            $product->update([
                'price' => $price,
                'default_min_qty' => $defaultMinQty,
                'is_active' => $isActive,
                'status' => $isActive ? 'active' : 'inactive',
                'unit' => ! empty($validated['unit']) ? trim((string) $validated['unit']) : $product->unit,
            ]);

            $defaultVariant = $product->variants()->orderByDesc('is_default')->orderBy('id')->first();
            if ($defaultVariant !== null) {
                $defaultVariant->update([
                    'bulk_price' => $price,
                    'min_bulk_qty' => $defaultMinQty,
                    'status' => $isActive ? 'active' : 'inactive',
                ]);
            }
        });

        return back()->with('success', "{$product->name} updated.");
    }
}
