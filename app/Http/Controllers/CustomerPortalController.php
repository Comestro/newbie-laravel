<?php

namespace App\Http\Controllers;

use App\Enums\UserRole;
use App\Mail\KycSubmittedAdminMail;
use App\Models\Address;
use App\Models\Order;
use App\Models\RetailerProfile;
use App\Models\Setting;
use App\Models\User;
use App\Notifications\NewUserRegisteredNotification;
use App\Services\ImageKitService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CustomerPortalController extends Controller
{
    public function orders(): Response
    {
        $orders = Order::where('user_id', Auth::id())
            ->with('items')
            ->latest()
            ->get();

        return Inertia::render('Customer/Orders', [
            'orders' => $orders,
        ]);
    }

    public function orderView(string $orderNumber): Response
    {
        $order = Order::where('order_number', $orderNumber)
            ->where('user_id', Auth::id())
            ->with(['items.variant.product', 'address', 'invoice', 'refunds'])
            ->firstOrFail();

        return Inertia::render('Customer/OrderShow', [
            'order' => $order,
        ]);
    }

    public function orderInvoice(string $orderNumber): Response
    {
        $order = Order::where('order_number', $orderNumber)
            ->where('user_id', Auth::id())
            ->whereHas('invoice')
            ->with('invoice')
            ->firstOrFail();

        return Inertia::render('Invoices/Show', [
            'invoice' => $order->invoice,
        ]);
    }

    public function addresses(): Response
    {
        $addresses = Address::where('user_id', Auth::id())
            ->orderByDesc('is_default')
            ->get();

        return Inertia::render('Customer/Addresses', [
            'addresses' => $addresses,
        ]);
    }

    public function storeAddress(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'id' => 'nullable|exists:addresses,id',
            'label' => 'required|string|max:255',
            'line1' => 'required|string|max:255',
            'line2' => 'nullable|string|max:255',
            'city' => 'required|string|max:255',
            'state' => 'required|string|max:255',
            'pincode' => ['required', 'string', 'regex:/^\d{6}$/'],
            'phone' => ['required', 'string', 'regex:/^[6-9]\d{9}$/'],
            'is_default' => 'nullable|boolean',
        ]);

        $userId = Auth::id();
        $isDefault = $request->boolean('is_default', false);

        if ($isDefault) {
            Address::where('user_id', $userId)->update(['is_default' => false]);
        }

        $addressData = [
            'label' => Str::title(trim($validated['label'])),
            'line1' => Str::title(trim($validated['line1'])),
            'line2' => ! empty($validated['line2']) ? Str::title(trim($validated['line2'])) : null,
            'city' => Str::title(trim($validated['city'])),
            'state' => Str::title(trim($validated['state'])),
            'pincode' => $validated['pincode'],
            'phone' => $validated['phone'],
        ];

        if (! empty($validated['id'])) {
            $address = Address::where('id', $validated['id'])
                ->where('user_id', $userId)
                ->firstOrFail();

            $address->update([
                ...$addressData,
                'is_default' => $isDefault,
            ]);
            $msg = 'Address updated successfully.';
        } else {
            Address::create([
                ...$addressData,
                'user_id' => $userId,
                'is_default' => $isDefault || Address::where('user_id', $userId)->count() === 0,
            ]);
            $msg = 'Address added successfully.';
        }

        return back()->with('success', $msg);
    }

    public function deleteAddress(Address $address): RedirectResponse
    {
        if ($address->user_id !== Auth::id()) {
            abort(403);
        }

        $address->delete();

        return back()->with('success', 'Address deleted successfully.');
    }

    public function lookupPincode(string $pincode): JsonResponse
    {
        if (! preg_match('/^\d{6}$/', $pincode)) {
            return response()->json(['found' => false]);
        }

        $cacheKey = "pincode_lookup_v2_{$pincode}";
        $cached = Cache::get($cacheKey);
        if (is_array($cached) && ($cached['found'] ?? false)) {
            return response()->json($cached);
        }

        try {
            $response = Http::withHeaders([
                'User-Agent' => 'Mozilla/5.0',
                'Accept' => 'application/json',
            ])
                ->withOptions([
                    'curl' => [CURLOPT_IPRESOLVE => CURL_IPRESOLVE_V4],
                ])
                ->timeout(15)
                ->get("https://api.postalpincode.in/pincode/{$pincode}");
            if ($response->successful()) {
                $payload = $response->json();
                $first = is_array($payload) ? ($payload[0] ?? null) : null;
                if (($first['Status'] ?? '') === 'Success' && ! empty($first['PostOffice'][0])) {
                    $po = $first['PostOffice'][0];
                    $result = [
                        'found' => true,
                        'city' => $po['District'] ?? ($po['Block'] ?? ($po['Name'] ?? '')),
                        'state' => $po['State'] ?? '',
                    ];
                    Cache::put($cacheKey, $result, now()->addDays(7));

                    return response()->json($result);
                }

                if (($first['Status'] ?? '') === 'Error') {
                    return response()->json(['found' => false]);
                }
            }
        } catch (\Throwable $e) {
            // Ignore external API timeout/error and let user type manually
        }

        return response()->json(['found' => false, 'unavailable' => true]);
    }

    public function setDefaultAddress(Address $address): RedirectResponse
    {
        if ($address->user_id !== Auth::id()) {
            abort(403);
        }

        Address::where('user_id', Auth::id())->update(['is_default' => false]);
        $address->update(['is_default' => true]);

        return back()->with('success', 'Default address updated.');
    }

    public function profile(): Response
    {
        return Inertia::render('Customer/Profile', [
            'user' => Auth::user(),
        ]);
    }

    public function updateProfile(Request $request, ImageKitService $imageKitService): RedirectResponse
    {
        $user = Auth::user();

        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'min:2',
                'max:100',
                'regex:/^[\pL\s\.\'\-]+$/u',
            ],
            'phone' => ['nullable', 'string', 'regex:/^[6-9]\d{9}$/'],
            'password' => 'nullable|string|min:8|max:100',
            'avatar' => 'nullable|image|max:2048',
        ]);

        $user->name = trim($validated['name']);
        $user->phone = ! empty($validated['phone']) ? trim($validated['phone']) : null;

        $passwordChanged = false;
        if (! empty($validated['password'])) {
            $user->password = Hash::make($validated['password']);
            $passwordChanged = true;
        }

        $user->save();

        if ($passwordChanged) {
            $request->session()->regenerate();
        }

        if ($request->hasFile('avatar')) {
            $imageKitService->queueUpload($request->file('avatar'), User::class, $user->id, 'profile_pic', '/avatars');
        }

        return back()->with('success', 'Profile updated successfully.');
    }

    public function wishlist(): Response
    {
        $wishlists = Auth::user()->wishlists()
            ->with([
                'product' => fn ($q) => $q->where('status', 'active')->with([
                    'category',
                    'variants' => fn ($vq) => $vq->where('status', 'active')->orderBy('retail_price'),
                ]),
                'variant' => fn ($q) => $q->where('status', 'active'),
            ])
            ->latest()
            ->get()
            ->filter(fn ($w) => $w->product !== null && ($w->product_variant_id === null || $w->variant !== null))
            ->values();

        return Inertia::render('Customer/Wishlist', [
            'wishlists' => $wishlists,
        ]);
    }

    public function applyRetailer(): Response
    {
        return Inertia::render('Customer/ApplyRetailer', [
            'user' => Auth::user()->load('addresses'),
        ]);
    }

    private function queueKycImage(
        Request $request,
        ImageKitService $imageKitService,
        string $field,
        string $modelClass,
        int $modelId,
        string $column,
        string $folder,
        ?string $existing
    ): void {
        if (! $request->hasFile($field)) {
            return;
        }

        if ($existing && str_starts_with($existing, 'private://')) {
            $localPath = substr($existing, strlen('private://'));
            if (Storage::disk('local')->exists($localPath)) {
                Storage::disk('local')->delete($localPath);
            }
        } elseif ($existing && ! str_starts_with($existing, 'http') && ! str_starts_with($existing, '/') && Storage::disk('public')->exists($existing)) {
            Storage::disk('public')->delete($existing);
        }

        $imageKitService->queueUpload($request->file($field), $modelClass, $modelId, $column, $folder);
    }

    public function submitRetailer(Request $request, ImageKitService $imageKitService): RedirectResponse
    {
        $user = Auth::user();
        $existingProfile = RetailerProfile::where('user_id', $user->id)->first();

        if ($existingProfile?->status === 'VERIFIED') {
            return back()->with('error', 'Verified KYC details cannot be edited.');
        }

        $validated = $request->validate([
            'shop_name' => 'required|string|max:255',
            'phone' => ['required', 'string', 'regex:/^[6-9]\d{9}$/'],
            'line1' => 'required|string|max:255',
            'line2' => 'nullable|string|max:255',
            'city' => 'required|string|max:100',
            'state' => 'required|string|max:100',
            'pincode' => 'required|string|size:6',
            'gst_number' => 'nullable|string|max:20',
            'shop_image' => ($existingProfile?->shop_image ? 'nullable' : 'required').'|image|max:4096',
            'avatar' => 'nullable|image|max:2048',
            'aadhaar_card' => ['required', 'string', 'regex:/^\d{12}$/'],
            'aadhaar_front' => ($existingProfile?->aadhaar_card_front ? 'nullable' : 'required').'|image|max:4096',
            'aadhaar_back' => ($existingProfile?->aadhaar_card_back ? 'nullable' : 'required').'|image|max:4096',
            'sync_delivery_address' => 'nullable|boolean',
        ]);

        $shopName = Str::title(trim($validated['shop_name']));
        $line1 = Str::title(trim($validated['line1']));
        $line2 = ! empty($validated['line2']) ? Str::title(trim($validated['line2'])) : null;
        $city = Str::title(trim($validated['city']));
        $state = Str::title(trim($validated['state']));
        $pincode = trim($validated['pincode']);

        $shopAddress = $line1.($line2 ? ", {$line2}" : '').", {$city}, {$state} - {$pincode}";

        $profileData = [
            'shop_name' => $shopName,
            'shop_address' => $shopAddress,
            'gst_number' => ! empty($validated['gst_number']) ? strtoupper(trim($validated['gst_number'])) : null,
            'shop_image' => $existingProfile?->shop_image,
            'aadhaar_card' => $validated['aadhaar_card'],
            'aadhaar_card_front' => $existingProfile?->aadhaar_card_front,
            'aadhaar_card_back' => $existingProfile?->aadhaar_card_back,
            'status' => 'PENDING',
            'rejection_reason' => null,
        ];

        $profile = RetailerProfile::updateOrCreate(
            ['user_id' => $user->id],
            $profileData
        );

        $phone = trim($validated['phone']);
        if ($user->phone !== $phone) {
            $user->update(['phone' => $phone]);
        }

        $this->queueKycImage($request, $imageKitService, 'avatar', User::class, $user->id, 'profile_pic', '/retailer/avatars', $user->profile_pic);
        $this->queueKycImage($request, $imageKitService, 'shop_image', RetailerProfile::class, $profile->id, 'shop_image', '/retailer/shops', $existingProfile?->shop_image);
        $this->queueKycImage($request, $imageKitService, 'aadhaar_front', RetailerProfile::class, $profile->id, 'aadhaar_card_front', '/retailer/aadhaar', $existingProfile?->aadhaar_card_front);
        $this->queueKycImage($request, $imageKitService, 'aadhaar_back', RetailerProfile::class, $profile->id, 'aadhaar_card_back', '/retailer/aadhaar', $existingProfile?->aadhaar_card_back);

        NewUserRegisteredNotification::notifyAdmins($user, $validated['shop_name']);

        try {
            $recipientEmails = User::where('role', UserRole::ADMIN)
                ->whereNotNull('email')
                ->pluck('email');

            $storeEmail = trim((string) Setting::getValue('store_email', ''));
            if ($storeEmail !== '' && filter_var($storeEmail, FILTER_VALIDATE_EMAIL)) {
                $recipientEmails->push($storeEmail);
            }

            foreach ($recipientEmails->unique()->filter() as $adminEmail) {
                Mail::to($adminEmail)->queue(new KycSubmittedAdminMail($user, $profile));
            }
        } catch (\Throwable $e) {
            Log::warning('Failed to queue KYC admin notification email', [
                'user_id' => $user->id,
                'error' => $e->getMessage(),
            ]);
        }

        // Automatically copy & save this shop address as default delivery address
        $existingShopAddress = Address::where('user_id', $user->id)
            ->where('label', 'Shop')
            ->first();

        $hasOtherDefault = Address::where('user_id', $user->id)
            ->where('is_default', true)
            ->where('id', '!=', $existingShopAddress?->id ?? 0)
            ->exists();

        $addressData = [
            'user_id' => $user->id,
            'label' => 'Shop',
            'line1' => $line1,
            'line2' => $line2,
            'city' => $city,
            'state' => $state,
            'pincode' => $pincode,
            'phone' => $phone,
            'is_default' => ! $hasOtherDefault,
        ];

        if (! $existingShopAddress) {
            Address::create($addressData);
        } else {
            $existingShopAddress->update($addressData);
        }

        return back()->with('success', 'Your retailer verification details have been submitted successfully.');
    }

    public function kycDocument(RetailerProfile $profile, string $side): StreamedResponse
    {
        /** @var User $user */
        $user = Auth::user();
        $isOwner = (int) $profile->user_id === (int) $user->id;
        $isAuthorizedReviewer = $user->canAccessAdmin() && $user->hasAdminPermission('retailers');

        if (! $isOwner && ! $isAuthorizedReviewer) {
            abort(403, 'Unauthorized access to KYC document.');
        }

        $rawValue = $side === 'front' ? $profile->aadhaar_card_front : $profile->aadhaar_card_back;
        if (! $rawValue || ! str_starts_with($rawValue, 'private://')) {
            abort(404);
        }

        $localPath = substr($rawValue, strlen('private://'));
        if (! Storage::disk('local')->exists($localPath)) {
            abort(404);
        }

        return Storage::disk('local')->response($localPath);
    }

    public function accounts(): Response
    {
        return Inertia::render('Customer/Accounts');
    }
}
