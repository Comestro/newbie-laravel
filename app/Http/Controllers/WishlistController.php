<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class WishlistController extends Controller
{
    public function toggle(Request $request, Product $product): RedirectResponse|JsonResponse
    {
        $variantId = $request->input('variant_id');
        $variant = $variantId
            ? ProductVariant::where('id', $variantId)->where('product_id', $product->id)->firstOrFail()
            : null;

        if (!Auth::check()) {
            if ($variant) {
                $wishlistVariants = array_map('intval', (array) session('wishlist_variants', []));
                if (in_array($variant->id, $wishlistVariants, true)) {
                    $wishlistVariants = array_values(array_diff($wishlistVariants, [$variant->id]));
                    $wishlisted = false;
                    $message = 'Removed from wishlist';
                } else {
                    $wishlistVariants[] = $variant->id;
                    $wishlisted = true;
                    $message = 'Added to wishlist';
                }
                session(['wishlist_variants' => $wishlistVariants]);
            } else {
                $wishlist = (array) session('wishlist', []);
                if (in_array($product->id, $wishlist)) {
                    $wishlist = array_values(array_diff($wishlist, [$product->id]));
                    $wishlisted = false;
                    $message = 'Removed from wishlist';
                } else {
                    $wishlist[] = $product->id;
                    $wishlisted = true;
                    $message = 'Added to wishlist';
                }
                session(['wishlist' => $wishlist]);
            }

            if ($request->expectsJson()) {
                return response()->json([
                    'wishlisted' => $wishlisted,
                    'message' => $message,
                    ...$this->currentWishlistIds($request),
                ]);
            }

            return back()->with('success', $message);
        }

        if ($variant) {
            $deleted = Auth::user()->wishlists()
                ->where('product_variant_id', $variant->id)
                ->delete();

            if (! $deleted) {
                Auth::user()->wishlists()->create([
                    'product_id' => $product->id,
                    'product_variant_id' => $variant->id,
                ]);
            }
        } else {
            $deleted = Auth::user()->wishlists()->where('product_id', $product->id)->delete();

            if (! $deleted) {
                $defaultVariantId = $product->variants()
                    ->where('status', 'active')
                    ->orderByDesc('is_default')
                    ->value('id');

                Auth::user()->wishlists()->create([
                    'product_id' => $product->id,
                    'product_variant_id' => $defaultVariantId,
                ]);
            }
        }

        $wishlisted = ! $deleted;
        $message = $wishlisted ? 'Added to wishlist' : 'Removed from wishlist';

        if ($request->expectsJson()) {
            return response()->json([
                'wishlisted' => $wishlisted,
                'message' => $message,
                ...$this->currentWishlistIds($request),
            ]);
        }

        return back()->with('success', $message);
    }

    public function destroy(Request $request, Product $product): RedirectResponse|JsonResponse
    {
        $variantId = $request->input('variant_id');

        if (!Auth::check()) {
            if ($variantId) {
                $wishlistVariants = array_values(array_diff(
                    array_map('intval', (array) session('wishlist_variants', [])),
                    [(int) $variantId]
                ));
                session(['wishlist_variants' => $wishlistVariants]);
            } else {
                $wishlist = array_values(array_diff((array) session('wishlist', []), [$product->id]));
                session(['wishlist' => $wishlist]);
            }
        } else {
            if ($variantId) {
                Auth::user()->wishlists()->where('product_variant_id', (int) $variantId)->delete();
            } else {
                Auth::user()->wishlists()->where('product_id', $product->id)->delete();
            }
        }

        if ($request->expectsJson()) {
            return response()->json([
                'wishlisted' => false,
                'message' => 'Removed from wishlist',
                ...$this->currentWishlistIds($request),
            ]);
        }

        return back()->with('success', 'Removed from wishlist');
    }

    /**
     * @return array{wishlistProductIds: array<int, int>, wishlistVariantIds: array<int, int>}
     */
    private function currentWishlistIds(Request $request): array
    {
        $user = $request->user();

        if ($user) {
            return [
                'wishlistProductIds' => $user->wishlists()->pluck('product_id')->map(fn ($id) => (int) $id)->values()->toArray(),
                'wishlistVariantIds' => $user->wishlists()->whereNotNull('product_variant_id')->pluck('product_variant_id')->map(fn ($id) => (int) $id)->values()->toArray(),
            ];
        }

        return [
            'wishlistProductIds' => array_values(array_map('intval', (array) $request->session()->get('wishlist', []))),
            'wishlistVariantIds' => array_values(array_map('intval', (array) $request->session()->get('wishlist_variants', []))),
        ];
    }
}

