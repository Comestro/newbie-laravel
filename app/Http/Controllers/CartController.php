<?php

namespace App\Http\Controllers;

use App\Models\Cart;
use App\Models\ProductVariant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class CartController extends Controller
{
    public function store(Request $request): RedirectResponse|JsonResponse
    {
        $request->validate([
            'variant_id' => 'required|exists:product_variants,id',
            'quantity' => 'nullable|integer|min:1',
        ]);

        $variantId = (int) $request->input('variant_id');
        $variant = ProductVariant::with('product')->findOrFail($variantId);
        $user = auth()->user();

        $isRetailer = $user && $user->isRetailer();
        $minBulkQty = max(1, (int) ($variant->min_bulk_qty ?? 1));
        $availableStock = (int) $variant->stock;

        if ($availableStock <= 0) {
            return $this->cartErrorResponse($request, 'This product is out of stock.');
        }

        $quantity = (int) $request->input('quantity', 1);

        if ($user) {
            $cart = Cart::firstOrCreate(['user_id' => $user->id]);
            $existing = $cart->items()->where('product_variant_id', $variant->id)->first();

            if ($isRetailer && !$existing && $quantity < $minBulkQty) {
                $quantity = $minBulkQty;
            }

            $newQuantity = ($existing?->quantity ?? 0) + $quantity;
            if ($newQuantity > $availableStock) {
                return $this->cartErrorResponse($request, "Only {$availableStock} unit(s) available in stock.");
            }

            $cart->items()->updateOrCreate(
                ['product_variant_id' => $variant->id],
                [
                    'product_id' => $variant->product_id,
                    'quantity' => $newQuantity,
                ]
            );

            return $this->cartSuccessResponse($request);
        }

        $cart = session('cart', []);

        if ($isRetailer && !isset($cart[$variantId]) && $quantity < $minBulkQty) {
            $quantity = $minBulkQty;
        }

        $newQuantity = (isset($cart[$variantId]) ? $cart[$variantId]['quantity'] : 0) + $quantity;
        if ($newQuantity > $availableStock) {
            return $this->cartErrorResponse($request, "Only {$availableStock} unit(s) available in stock.");
        }

        $itemPrice = $isRetailer && $variant->bulk_price !== null
            ? (float) $variant->bulk_price
            : (float) $variant->retail_price;

        if (isset($cart[$variantId])) {
            $cart[$variantId]['quantity'] = $newQuantity;
            $cart[$variantId]['stock'] = $availableStock;
        } else {
            $cart[$variantId] = [
                'id' => $variant->id,
                'product_id' => $variant->product->id,
                'name' => $variant->product->name . ' - ' . $variant->variant_name,
                'price' => $itemPrice,
                'unit_size' => $variant->unit_size,
                'image_url' => $variant->image_url,
                'quantity' => $quantity,
                'stock' => $availableStock,
                'brand' => $variant->product->brand,
                'min_bulk_qty' => $minBulkQty,
            ];
        }

        session(['cart' => $cart]);

        return $this->cartSuccessResponse($request);
    }

    public function update(Request $request): RedirectResponse|JsonResponse
    {
        $request->validate([
            'variant_id' => 'required',
            'change' => 'required|integer',
        ]);

        $variantId = (int) $request->input('variant_id');
        $change = (int) $request->input('change');
        $user = auth()->user();

        if ($user) {
            $cart = $user->cart;
            $item = $cart?->items()->where('product_variant_id', $variantId)->first();

            if ($item) {
                $variant = ProductVariant::find($variantId);
                $availableStock = (int) ($variant?->stock ?? 0);
                $newQuantity = $item->quantity + $change;

                if ($change > 0 && $newQuantity > $availableStock) {
                    return $this->cartErrorResponse($request, $availableStock <= 0 ? 'This product is out of stock.' : "Only {$availableStock} unit(s) available in stock.");
                }

                $minBulkQty = $user->isRetailer()
                    ? max(1, (int) ($variant?->min_bulk_qty ?? 1))
                    : 1;

                if ($newQuantity < $minBulkQty || $newQuantity <= 0) {
                    $item->delete();
                } else {
                    $item->update(['quantity' => $newQuantity]);
                }
            }

            return $this->cartSuccessResponse($request);
        }

        $cart = session('cart', []);

        if (isset($cart[$variantId])) {
            $variant = ProductVariant::find($variantId);
            $availableStock = (int) ($variant?->stock ?? 0);
            $newQuantity = $cart[$variantId]['quantity'] + $change;

            if ($change > 0 && $newQuantity > $availableStock) {
                $cart[$variantId]['stock'] = $availableStock;
                session(['cart' => $cart]);
                return $this->cartErrorResponse($request, $availableStock <= 0 ? 'This product is out of stock.' : "Only {$availableStock} unit(s) available in stock.");
            }

            $cart[$variantId]['quantity'] = $newQuantity;
            $cart[$variantId]['stock'] = $availableStock;

            if ($cart[$variantId]['quantity'] <= 0) {
                unset($cart[$variantId]);
            }

            session(['cart' => $cart]);
        }

        return $this->cartSuccessResponse($request);
    }

    public function destroy(Request $request): RedirectResponse|JsonResponse
    {
        $request->validate([
            'variant_id' => 'required',
        ]);

        $variantId = (int) $request->input('variant_id');
        $user = auth()->user();

        if ($user) {
            $user->cart?->items()->where('product_variant_id', $variantId)->delete();
            return $this->cartSuccessResponse($request, 'Item removed from cart.');
        }

        $cart = session('cart', []);
        if (isset($cart[$variantId])) {
            unset($cart[$variantId]);
            session(['cart' => $cart]);
        }

        return $this->cartSuccessResponse($request, 'Item removed from cart.');
    }

    public function clear(Request $request): RedirectResponse|JsonResponse
    {
        Cart::clearFor(auth()->user());
        return $this->cartSuccessResponse($request);
    }

    private function cartSuccessResponse(Request $request, ?string $message = null): RedirectResponse|JsonResponse
    {
        if ($request->expectsJson()) {
            return response()->json([
                'cart' => Cart::getFormattedCart(auth()->user()),
                'message' => $message,
            ]);
        }

        return $message ? back()->with('success', $message) : back();
    }

    private function cartErrorResponse(Request $request, string $message, int $status = 422): RedirectResponse|JsonResponse
    {
        if ($request->expectsJson()) {
            return response()->json([
                'cart' => Cart::getFormattedCart(auth()->user()),
                'message' => $message,
            ], $status);
        }

        return back()->with('error', $message);
    }
}
