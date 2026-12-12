<?php

namespace App\Http\Middleware;

use App\Http\Controllers\NotificationController;
use App\Models\Cart;
use App\Models\Category;
use App\Models\CoinSetting;
use App\Models\RetailerProfile;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();

        return [
            ...parent::share($request),
            'auth' => [
                'user' => $user ? [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'phone' => $user->phone,
                    'role' => $user->role instanceof \BackedEnum ? $user->role->value : $user->role,
                    'is_admin' => $user->isAdmin(),
                    'is_staff' => $user->isStaff(),
                    'can_access_admin' => $user->canAccessAdmin(),
                    'staff_permissions' => $user->isAdmin()
                        ? array_keys(User::ADMIN_MODULES)
                        : ($user->isStaff() ? ($user->staff_permissions ?? []) : []),
                    'admin_home_url' => $user->canAccessAdmin() ? $user->firstAdminRoute() : null,
                    'is_retailer' => $user->isRetailer(),
                    'apply_status' => $user->apply_status,
                    'is_kyc_approved' => $user->isKycApproved(),
                    'can_place_order' => $user->canPlaceOrder(),
                    'is_member' => $user->hasActiveMembership(),
                    'membership_paid_at' => $user->membership_paid_at,
                    'membership_expires_at' => $user->membership_expires_at,
                    'loyalty_points' => (int) $user->loyalty_points,
                    'needs_membership' => $user->needsMembershipToOrder(),
                    'kyc_reject_reason' => $user->kyc_reject_reason,
                    'profile_pic' => $user->profile_pic
                        ? (str_starts_with($user->profile_pic, 'http') || str_starts_with($user->profile_pic, '/')
                            ? $user->profile_pic
                            : asset('storage/'.$user->profile_pic))
                        : null,
                    'email_verified_at' => $user->email_verified_at,
                ] : null,
            ],
            'cart' => fn () => Cart::getFormattedCart($request->user()),
            'wishlistProductIds' => fn () => $request->user()
                ? $request->user()->wishlists()->pluck('product_id')->toArray()
                : (array) $request->session()->get('wishlist', []),
            'wishlistVariantIds' => fn () => $request->user()
                ? $request->user()->wishlists()->whereNotNull('product_variant_id')->pluck('product_variant_id')->map(fn ($id) => (int) $id)->values()->toArray()
                : array_values(array_map('intval', (array) $request->session()->get('wishlist_variants', []))),
            'categories' => fn () => Schema::hasTable('categories')
                ? Category::activeOrdered()
                : [],
            'loyaltyConfig' => fn () => Schema::hasTable('settings')
                ? Setting::getLoyaltyConfig()
                : [
                    'membership_fee' => 49,
                    'membership_bonus_points' => 5000,
                    'points_per_rupee' => 100,
                    'require_membership_for_order' => true,
                    'membership_required_for' => 'both',
                    'earn_points_on_order' => true,
                    'points_per_100_rupees' => 1,
                ],
            'businessConfig' => fn () => Schema::hasTable('settings')
                ? Setting::getBusinessConfig()
                : [
                    'store_name' => 'Newbie Service',
                    'store_email' => 'newbie.purnea@gmail.com',
                    'store_phone' => '+91 99733 86688',
                    'store_address' => 'Sipahi Tola, Madhubani Road, Purnea, Bihar',
                ],
            'flash' => [
                'success' => fn () => $request->session()->get('success') ?? $request->session()->get('status'),
                'error' => fn () => $request->session()->get('error'),
            ],
            'notifications' => fn () => NotificationController::payloadFor($user),
            'adminQuickPay' => function () use ($user): ?array {
                if (! $user || ! $user->canAccessAdmin()) {
                    return null;
                }

                if (! Schema::hasTable('retailer_profiles') || ! Schema::hasTable('coin_settings')) {
                    return null;
                }

                $coinSetting = CoinSetting::current();
                $retailers = RetailerProfile::query()
                    ->with('user')
                    ->orderByDesc('current_balance')
                    ->orderBy('shop_name')
                    ->get()
                    ->map(fn (RetailerProfile $profile): array => [
                        'id' => $profile->id,
                        'user_id' => $profile->user_id,
                        'shop_name' => $profile->shop_name,
                        'owner_name' => $profile->user?->name,
                        'phone' => $profile->phone ?: $profile->user?->phone,
                        'status' => $profile->status,
                        'current_balance' => round((float) $profile->current_balance, 2),
                        'coin_balance' => (int) $profile->coin_balance,
                    ])
                    ->values()
                    ->all();

                return [
                    'retailers' => $retailers,
                    'coinSettings' => [
                        'coins_per_amount' => (int) $coinSetting->coins_per_amount,
                        'amount_step' => (float) $coinSetting->amount_step,
                        'cash_bonus_multiplier' => (float) $coinSetting->cash_bonus_multiplier,
                        'milestone_amount' => $coinSetting->milestone_amount !== null ? (float) $coinSetting->milestone_amount : null,
                        'milestone_bonus_coins' => (int) $coinSetting->milestone_bonus_coins,
                        'coin_value_in_inr' => (float) $coinSetting->coin_value_in_inr,
                        'is_active' => (bool) $coinSetting->is_active,
                    ],
                ];
            },
        ];
    }
}
