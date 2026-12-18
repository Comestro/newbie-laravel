<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use App\Enums\UserRole;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Notifications\Notification as BaseNotification;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Laravel\Fortify\TwoFactorAuthenticatable;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, TwoFactorAuthenticatable;

    public const ADMIN_MODULES = [
        'dashboard' => ['label' => 'Dashboard', 'description' => 'View store overview, sales stats & charts', 'route' => '/admin/dashboard'],
        'banners' => ['label' => 'Banners', 'description' => 'Create, edit & toggle homepage banners', 'route' => '/admin/banners'],
        'categories' => ['label' => 'Categories', 'description' => 'Manage product categories & hierarchy', 'route' => '/admin/categories'],
        'products' => ['label' => 'Products', 'description' => 'Manage products, variants, prices & stock', 'route' => '/admin/products'],
        'orders' => ['label' => 'Orders', 'description' => 'View, edit, update status & generate invoices', 'route' => '/admin/orders'],
        'pay_later' => ['label' => 'Pay Later', 'description' => 'Manage customer/retailer Pay Later limits, dues & repayments', 'route' => '/admin/pay-later'],
        'customers' => ['label' => 'Customers', 'description' => 'View customer profiles & toggle account status', 'route' => '/admin/customers'],
        'retailers' => ['label' => 'Retailers & KYC', 'description' => 'Add retailers & approve or reject KYC applications', 'route' => '/admin/review-retailer'],
        'coupons' => ['label' => 'Coupons', 'description' => 'Create & manage discount promo codes', 'route' => '/admin/coupons'],
        'offers' => ['label' => 'Offers', 'description' => 'Create & manage automatic store offers', 'route' => '/admin/offers'],
        'settings' => ['label' => 'Settings', 'description' => 'Manage store info, membership & loyalty rules', 'route' => '/admin/settings'],
    ];

    protected $fillable = [
        'name',
        'email',
        'google_id',
        'email_verified_at',
        'password',
        'phone',
        'mobile',
        'role',
        'staff_permissions',
        'is_active',
        'pay_later_enabled',
        'credit_limit',
        'is_member',
        'loyalty_points',
        'current_loyalty_level_id',
        'lifetime_eligible_spending',
        'membership_paid_at',
        'membership_expires_at',
        'profile_pic',
        'last_login_at',
    ];

    protected $attributes = [
        'is_active' => true,
    ];

    protected $hidden = [
        'password',
        'two_factor_secret',
        'two_factor_recovery_codes',
        'remember_token',
    ];

    protected $appends = [
        'shop_name',
        'shop_address',
        'gst_number',
        'shop_image',
        'apply_status',
        'aadhaar_card',
        'aadhaar_card_front',
        'aadhaar_card_back',
        'kyc_reject_reason',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'role' => UserRole::class,
            'staff_permissions' => 'array',
            'is_active' => 'boolean',
            'pay_later_enabled' => 'boolean',
            'credit_limit' => 'decimal:2',
            'is_member' => 'boolean',
            'loyalty_points' => 'integer',
            'lifetime_eligible_spending' => 'decimal:2',
            'membership_paid_at' => 'datetime',
            'membership_expires_at' => 'datetime',
            'last_login_at' => 'datetime',
        ];
    }

    protected function name(): Attribute
    {
        return Attribute::make(
            get: fn (?string $value) => $value !== null ? Str::title(trim($value)) : null,
            set: fn (?string $value) => $value !== null ? Str::title(trim($value)) : null,
        );
    }

    public function initials(): string
    {
        return Str::of($this->name)
            ->explode(' ')
            ->take(2)
            ->map(fn ($word) => Str::substr($word, 0, 1))
            ->implode('');
    }

    public function retailerProfile(): HasOne
    {
        return $this->hasOne(RetailerProfile::class);
    }

    public function retailerKyc(): HasOne
    {
        return $this->hasOne(RetailerProfile::class);
    }

    public function getShopNameAttribute(): ?string
    {
        return $this->retailerProfile?->shop_name;
    }

    public function getShopAddressAttribute(): ?string
    {
        return $this->retailerProfile?->shop_address;
    }

    public function getGstNumberAttribute(): ?string
    {
        return $this->retailerProfile?->gst_number;
    }

    public function getShopImageAttribute(): ?string
    {
        return $this->retailerProfile?->shop_image;
    }

    public function getApplyStatusAttribute(): ?string
    {
        return $this->retailerProfile?->status;
    }

    public function getAadhaarCardAttribute(): ?string
    {
        return $this->retailerProfile?->aadhaar_card;
    }

    public function getAadhaarCardFrontAttribute(): ?string
    {
        $val = $this->retailerProfile?->aadhaar_card_front;
        if (is_string($val) && str_starts_with($val, 'private://') && $this->retailerProfile) {
            return route('kyc.document', ['profile' => $this->retailerProfile->id, 'side' => 'front']);
        }

        return $val;
    }

    public function getAadhaarCardBackAttribute(): ?string
    {
        $val = $this->retailerProfile?->aadhaar_card_back;
        if (is_string($val) && str_starts_with($val, 'private://') && $this->retailerProfile) {
            return route('kyc.document', ['profile' => $this->retailerProfile->id, 'side' => 'back']);
        }

        return $val;
    }

    public function getKycRejectReasonAttribute(): ?string
    {
        return $this->retailerProfile?->rejection_reason;
    }

    public function addresses(): HasMany
    {
        return $this->hasMany(Address::class);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function isAdmin(): bool
    {
        return $this->role === UserRole::ADMIN;
    }

    public function isStaff(): bool
    {
        return $this->role === UserRole::STAFF;
    }

    public function canAccessAdmin(): bool
    {
        return $this->isAdmin() || $this->isStaff();
    }

    public function hasAdminPermission(string $module): bool
    {
        if ($this->isAdmin()) {
            return true;
        }

        if (! $this->isStaff()) {
            return false;
        }

        return in_array($module, $this->staff_permissions ?? [], true);
    }

    public function firstAdminRoute(): string
    {
        if ($this->isAdmin()) {
            return '/admin/dashboard';
        }

        $permissions = $this->staff_permissions ?? [];
        foreach (self::ADMIN_MODULES as $key => $meta) {
            if (in_array($key, $permissions, true)) {
                return $meta['route'];
            }
        }

        return '/';
    }

    public function isRetailer(): bool
    {
        return $this->role === UserRole::RETAILER;
    }

    public function isKycApproved(): bool
    {
        $status = strtoupper((string) ($this->retailerProfile?->status ?? ''));

        return $status === 'VERIFIED' || $status === 'APPROVED';
    }

    public function wishlists(): HasMany
    {
        return $this->hasMany(Wishlist::class);
    }

    public function cart(): HasOne
    {
        return $this->hasOne(Cart::class);
    }

    public function loyaltyTransactions(): HasMany
    {
        return $this->hasMany(LoyaltyTransaction::class);
    }

    public function currentLoyaltyLevel(): BelongsTo
    {
        return $this->belongsTo(LoyaltyLevel::class, 'current_loyalty_level_id');
    }

    public function loyaltyLevelHistories(): HasMany
    {
        return $this->hasMany(UserLoyaltyLevelHistory::class);
    }

    public function loyaltyMilestoneAchievements(): HasMany
    {
        return $this->hasMany(UserLoyaltyMilestone::class);
    }

    public function payLaterTransactions(): HasMany
    {
        return $this->hasMany(PayLaterTransaction::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function refunds(): HasMany
    {
        return $this->hasMany(Refund::class);
    }

    public function hasActiveMembership(): bool
    {
        if (! $this->is_member) {
            return false;
        }

        if ($this->membership_expires_at && $this->membership_expires_at->isPast()) {
            return false;
        }

        return true;
    }

    public function needsMembershipToOrder(): bool
    {
        if ($this->canAccessAdmin()) {
            return false;
        }

        $config = Setting::getLoyaltyConfig();
        if (! $config['require_membership_for_order']) {
            return false;
        }

        if (($config['membership_required_for'] ?? 'both') === 'retailer' && ! $this->isRetailer()) {
            return false;
        }

        return ! $this->hasActiveMembership();
    }

    public function canPlaceOrder(): bool
    {
        if ($this->needsMembershipToOrder()) {
            return false;
        }

        if ($this->isRetailer()) {
            return $this->isKycApproved();
        }

        return true;
    }

    /**
     * Send a notification without failing the caller if the broadcast server is offline.
     */
    public static function sendNotificationSafely(mixed $notifiables, BaseNotification $notification): void
    {
        if (blank($notifiables)) {
            return;
        }

        $recipients = is_iterable($notifiables) ? $notifiables : [$notifiables];

        foreach ($recipients as $recipient) {
            if (! $recipient) {
                continue;
            }

            try {
                Notification::send($recipient, $notification);
            } catch (\Throwable $e) {
                Log::warning('Notification delivery failed for recipient.', [
                    'recipient_id' => $recipient->id ?? null,
                    'notification' => $notification::class,
                    'error' => $e->getMessage(),
                ]);
            }
        }
    }

    /**
     * Notify all admin users and active staff members permitted for the given module.
     */
    public static function notifyAdmins(BaseNotification $notification, ?string $module = null): void
    {
        $recipients = static::where('role', UserRole::ADMIN)->get();

        if ($module !== null) {
            $permittedStaff = static::where('role', UserRole::STAFF)
                ->where('is_active', true)
                ->get()
                ->filter(fn (User $staff) => $staff->hasAdminPermission($module));

            $recipients = $recipients->merge($permittedStaff)->unique('id')->values();
        }

        if ($recipients->isNotEmpty()) {
            static::sendNotificationSafely($recipients, $notification);
        }
    }

    /**
     * Notify this user safely.
     */
    public function notifySafely(BaseNotification $notification): void
    {
        static::sendNotificationSafely($this, $notification);
    }
}
