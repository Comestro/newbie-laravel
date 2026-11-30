<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use App\Enums\UserRole;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Notifications\Notification as BaseNotification;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Laravel\Fortify\TwoFactorAuthenticatable;

class User extends Authenticatable
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasFactory, Notifiable, TwoFactorAuthenticatable;

    protected $fillable = [
        'name',
        'email',
        'password',
        'phone',
        'mobile',
        'role',
        'is_active',
        'is_member',
        'loyalty_points',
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
            'is_active' => 'boolean',
            'is_member' => 'boolean',
            'loyalty_points' => 'integer',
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
            ->map(fn($word) => Str::substr($word, 0, 1))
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
        return $this->retailerProfile?->aadhaar_card_front;
    }

    public function getAadhaarCardBackAttribute(): ?string
    {
        return $this->retailerProfile?->aadhaar_card_back;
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

    public function isRetailer(): bool
    {
        return $this->role === UserRole::RETAILER;
    }

    public function isKycApproved(): bool
    {
        $status = strtoupper((string) ($this->retailerProfile?->status ?? ''));
        return $status === 'VERIFIED' || $status === 'APPROVED';
    }

    public function wishlists(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(Wishlist::class);
    }

    public function loyaltyTransactions(): HasMany
    {
        return $this->hasMany(LoyaltyTransaction::class);
    }

    public function hasActiveMembership(): bool
    {
        if (!$this->is_member) {
            return false;
        }

        if ($this->membership_expires_at && $this->membership_expires_at->isPast()) {
            return false;
        }

        return true;
    }

    public function needsMembershipToOrder(): bool
    {
        if ($this->isAdmin()) {
            return false;
        }

        $config = Setting::getLoyaltyConfig();
        if (!$config['require_membership_for_order']) {
            return false;
        }

        if (($config['membership_required_for'] ?? 'both') === 'retailer' && !$this->isRetailer()) {
            return false;
        }

        return !$this->hasActiveMembership();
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

        try {
            Notification::send($notifiables, $notification);
        } catch (\Throwable) {
            // Do not block primary flows if broadcast server is offline
        }
    }

    /**
     * Notify all admin users safely.
     */
    public static function notifyAdmins(BaseNotification $notification): void
    {
        $admins = static::where('role', UserRole::ADMIN)->get();
        if ($admins->isNotEmpty()) {
            static::sendNotificationSafely($admins, $notification);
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
