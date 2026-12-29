<?php

namespace App\Http\Middleware;

use App\Models\Cart;
use App\Models\Category;
use App\Models\Setting;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    public const NEW_YEAR_POPUP_EXPIRES_AT_IST = '2027-01-06 00:00:00';

    public const NEW_YEAR_POPUP_TIMEZONE = 'Asia/Kolkata';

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
            'notifications' => fn () => $user && Schema::hasTable('notifications')
                ? [
                    'unread_count' => $user->unreadNotifications()->count(),
                    'items' => $user->notifications()->latest()->take(15)->get()->map(fn ($n) => [
                        'id' => $n->id,
                        'data' => $n->data,
                        'read_at' => $n->read_at,
                        'created_at' => $n->created_at?->diffForHumans(),
                    ]),
                ]
                : null,
            'newYearPopup' => fn () => $this->resolveNewYearPopupConfig($request),
        ];
    }

    private function resolveNewYearPopupConfig(Request $request): array
    {
        $expiresAt = Carbon::createFromFormat(
            'Y-m-d H:i:s',
            self::NEW_YEAR_POPUP_EXPIRES_AT_IST,
            self::NEW_YEAR_POPUP_TIMEZONE
        );
        $now = Carbon::now(self::NEW_YEAR_POPUP_TIMEZONE);

        $isExcludedWorkflow = $request->is(
            'admin*',
            'retailer*',
            'checkout*',
            'order-success*',
            'order-view*',
            'my-orders*',
            'pay-later*',
            'loyalty*',
            'profile*',
            'my-addresses*',
            'addresses*',
            'apply-to-retailer*',
            'kyc-documents*',
            'artisan*',
            'login',
            'register*',
            'forgot-password*',
            'reset-password*',
            'coming-soon*'
        );

        return [
            'active' => ! $isExcludedWorkflow && $now->lt($expiresAt),
            'expiresAt' => $expiresAt->toIso8601String(),
            'serverNow' => $now->toIso8601String(),
            'timezone' => self::NEW_YEAR_POPUP_TIMEZONE,
        ];
    }
}
