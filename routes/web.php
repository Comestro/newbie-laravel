<?php

use App\Http\Controllers\AccountLedgerController;
use App\Http\Controllers\Admin\AdminBannerController;
use App\Http\Controllers\Admin\AdminCategoryController;
use App\Http\Controllers\Admin\AdminCouponController;
use App\Http\Controllers\Admin\AdminCustomerController;
use App\Http\Controllers\Admin\AdminCustomerLoyaltyController;
use App\Http\Controllers\Admin\AdminDashboardController;
use App\Http\Controllers\Admin\AdminFinanceController;
use App\Http\Controllers\Admin\AdminOfferController;
use App\Http\Controllers\Admin\AdminOrderController;
use App\Http\Controllers\Admin\AdminProductController;
use App\Http\Controllers\Admin\AdminRetailerReviewController;
use App\Http\Controllers\Admin\AdminSettingsController;
use App\Http\Controllers\Admin\AdminStaffController;
use App\Http\Controllers\Auth\ForgotPasswordOtpController;
use App\Http\Controllers\Auth\GoogleAuthController;
use App\Http\Controllers\Auth\RegisterOtpController;
use App\Http\Controllers\CartController;
use App\Http\Controllers\CustomerPortalController;
use App\Http\Controllers\LoyaltyController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\RazorpayWebhookController;
use App\Http\Controllers\RetailerController;
use App\Http\Controllers\ShopController;
use App\Http\Controllers\WishlistController;
use App\Http\Middleware\EnsureUserIsAdmin;
use App\Http\Middleware\EnsureUserIsRetailer;
use Illuminate\Support\Facades\Route;

// Public Shop Routes
Route::get('/', [ShopController::class, 'index'])->name('home');

Route::get('/public', [ShopController::class, 'index'])->name('home.preview');
Route::get('/coming-soon', [ShopController::class, 'comingSoon'])->name('coming-soon');

Route::get('/privacy-policy', [ShopController::class, 'privacyPolicy'])->name('privacy-policy');
Route::get('/sitemap.xml', [ShopController::class, 'sitemap'])->name('sitemap');
Route::post('/webhooks/razorpay', [RazorpayWebhookController::class, 'handle'])->name('webhooks.razorpay');
Route::get('/{slug}', [ShopController::class, 'dairyLanding'])
    ->whereIn('slug', [
        'dairy-products-in-purnea',
        'dairy-products-in-purnia',
        'milk-in-purnea',
        'milk-in-purnia',
        'dahi-curd-in-purnea',
        'dahi-curd-in-purnia',
        'lassi-in-purnea',
        'lassi-in-purnia',
        'paneer-in-purnea',
        'paneer-in-purnia',
        'packaged-drinking-water-in-purnea',
        'packaged-drinking-water-in-purnia',
    ])
    ->name('seo.landing');

// OTP Forgot Password Routes
Route::middleware('guest')->group(function () {
    Route::get('/register', [RegisterOtpController::class, 'show'])->name('register');
    Route::post('/register', [RegisterOtpController::class, 'sendOtp'])
        ->middleware('throttle:password-otp-send');
    Route::post('/register/send-otp', [RegisterOtpController::class, 'sendOtp'])
        ->middleware('throttle:password-otp-send')
        ->name('register.otp.send');
    Route::post('/register/resend-otp', [RegisterOtpController::class, 'resendOtp'])
        ->middleware('throttle:password-otp-send')
        ->name('register.otp.resend');
    Route::post('/register/verify-otp', [RegisterOtpController::class, 'verifyOtp'])
        ->middleware('throttle:password-otp-verify')
        ->name('register.otp.verify');
    Route::post('/register/back', [RegisterOtpController::class, 'backToDetails'])
        ->name('register.otp.back');

    Route::get('/forgot-password', [ForgotPasswordOtpController::class, 'show'])->name('password.request');
    Route::post('/forgot-password/send-otp', [ForgotPasswordOtpController::class, 'sendOtp'])
        ->middleware('throttle:password-otp-send')
        ->name('password.otp.send');
    Route::post('/forgot-password/verify-otp', [ForgotPasswordOtpController::class, 'verifyOtp'])
        ->middleware('throttle:password-otp-verify')
        ->name('password.otp.verify');
    Route::post('/forgot-password/reset', [ForgotPasswordOtpController::class, 'resetPassword'])
        ->name('password.otp.reset');

    Route::get('/auth/google/redirect', [GoogleAuthController::class, 'redirect'])->name('auth.google.redirect');
    Route::get('/auth/google/callback', [GoogleAuthController::class, 'callback'])->name('auth.google.callback');
});
Route::get('/search/suggestions', [ShopController::class, 'liveSearch'])->name('search.suggestions');
Route::get('/product/{product:slug}', [ShopController::class, 'show'])->name('product.show');
Route::get('/pincode/{pincode}', [CustomerPortalController::class, 'lookupPincode'])
    ->where('pincode', '\d{6}')
    ->name('pincode.lookup');

// Cart & Wishlist Routes
Route::post('/cart/add', [CartController::class, 'store'])->name('cart.add');
Route::post('/cart/update', [CartController::class, 'update'])->name('cart.update');
Route::post('/cart/remove', [CartController::class, 'destroy'])->name('cart.remove');
Route::post('/cart/clear', [CartController::class, 'clear'])->name('cart.clear');

Route::post('/wishlist/{product:id}/toggle', [WishlistController::class, 'toggle'])->name('wishlist.toggle');
Route::delete('/wishlist/{product:id}', [WishlistController::class, 'destroy'])->name('wishlist.destroy');

// Authenticated Customer Portal & Checkout
Route::middleware(['auth'])->group(function () {
    Route::get('/checkout', [ShopController::class, 'checkout'])->name('checkout');
    Route::post('/checkout/coupon', [OrderController::class, 'applyCoupon'])->name('checkout.coupon');
    Route::post('/checkout/razorpay-order', [OrderController::class, 'createRazorpayOrder'])->name('checkout.razorpay-order');
    Route::post('/checkout', [OrderController::class, 'store'])->name('checkout.place-order');
    Route::get('/order-success/{order}', [ShopController::class, 'orderSuccess'])->name('ordersuccess');

    Route::get('/my-orders', [CustomerPortalController::class, 'orders'])->name('myorders');
    Route::get('/order-view/{order}', [CustomerPortalController::class, 'orderView'])->name('orderview');
    Route::get('/order-view/{order}/invoice', [CustomerPortalController::class, 'orderInvoice'])->name('order.invoice');
    Route::get('/my-addresses', [CustomerPortalController::class, 'addresses'])->name('myaddresses');
    Route::post('/my-addresses', [CustomerPortalController::class, 'storeAddress'])->name('myaddresses.store');
    Route::delete('/my-addresses/{address}', [CustomerPortalController::class, 'deleteAddress'])->name('myaddresses.destroy');
    Route::post('/my-addresses/{address}/default', [CustomerPortalController::class, 'setDefaultAddress'])->name('myaddresses.default');

    Route::get('/profile', [CustomerPortalController::class, 'profile'])->name('profile');
    Route::post('/profile', [CustomerPortalController::class, 'updateProfile'])->name('profile.update');
    Route::get('/wishlist', [CustomerPortalController::class, 'wishlist'])->name('wishlist');
    Route::get('/apply-to-retailer', [CustomerPortalController::class, 'applyRetailer'])->name('applytoretailer');
    Route::post('/apply-to-retailer', [CustomerPortalController::class, 'submitRetailer'])->name('applytoretailer.submit');
    Route::get('/accounts', [CustomerPortalController::class, 'accounts'])->name('accounts');

    Route::get('/my-khata', [AccountLedgerController::class, 'index'])->name('khata.index');
    Route::post('/my-khata/razorpay-order', [AccountLedgerController::class, 'createRazorpayOrder'])->name('khata.razorpay-order');
    Route::post('/my-khata/razorpay-verify', [AccountLedgerController::class, 'verifyRazorpayPayment'])->name('khata.razorpay-verify');
    Route::get('/my-khata/receipts/{payment}', [AccountLedgerController::class, 'receipt'])->name('khata.receipt');
    Route::get('/my-khata/statement', [AccountLedgerController::class, 'statement'])->name('khata.statement');

    Route::get('/loyalty', [LoyaltyController::class, 'index'])->name('loyalty.index');
    Route::post('/loyalty/membership/razorpay-order', [LoyaltyController::class, 'createMembershipOrder'])->name('loyalty.membership.order');
    Route::post('/loyalty/membership/verify', [LoyaltyController::class, 'verifyMembership'])->name('loyalty.membership.verify');
    Route::post('/loyalty/topup/razorpay-order', [LoyaltyController::class, 'createTopupOrder'])->name('loyalty.topup.order');
    Route::post('/loyalty/topup/verify', [LoyaltyController::class, 'verifyTopup'])->name('loyalty.topup.verify');

    Route::post('/notifications/{id}/read', [NotificationController::class, 'markAsRead'])->name('notifications.read');
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllAsRead'])->name('notifications.read-all');
});

// Admin Routes
Route::middleware(['auth', 'verified', EnsureUserIsAdmin::class])
    ->prefix('admin')
    ->name('admin.')
    ->group(function () {
        Route::get('/dashboard', [AdminDashboardController::class, 'index'])
            ->middleware(EnsureUserIsAdmin::class . ':dashboard')
            ->name('dashboard');

        Route::middleware(EnsureUserIsAdmin::class . ':products')->group(function () {
            Route::get('/products', [AdminProductController::class, 'index'])->name('products.index');
            Route::get('/products/create', [AdminProductController::class, 'create'])->name('products.create');
            Route::post('/products', [AdminProductController::class, 'store'])->name('products.store');
            Route::get('/products/{product:id}/edit', [AdminProductController::class, 'edit'])->name('products.edit');
            Route::match(['put', 'patch', 'post'], '/products/{product:id}', [AdminProductController::class, 'update'])->name('products.update');
            Route::post('/products/{product:id}/toggle-active', [AdminProductController::class, 'toggleActive'])->name('products.toggle-active');
            Route::post('/products/{product:id}/add-qty', [AdminProductController::class, 'addQty'])->name('products.add-qty');
            Route::delete('/products/{product:id}', [AdminProductController::class, 'destroy'])->name('products.destroy');
        });

        Route::middleware(EnsureUserIsAdmin::class . ':categories')->group(function () {
            Route::get('/categories', [AdminCategoryController::class, 'index'])->name('categories.index');
            Route::get('/categories/create', [AdminCategoryController::class, 'create'])->name('categories.create');
            Route::post('/categories', [AdminCategoryController::class, 'store'])->name('categories.store');
            Route::get('/categories/{category}/edit', [AdminCategoryController::class, 'edit'])->name('categories.edit');
            Route::match(['put', 'patch', 'post'], '/categories/{category}', [AdminCategoryController::class, 'update'])->name('categories.update');
            Route::post('/categories/{category}/toggle-active', [AdminCategoryController::class, 'toggleActive'])->name('categories.toggle-active');
            Route::delete('/categories/{category}', [AdminCategoryController::class, 'destroy'])->name('categories.destroy');
        });

        Route::middleware(EnsureUserIsAdmin::class . ':orders')->group(function () {
            Route::get('/orders', [AdminOrderController::class, 'index'])->name('orders.index');
            Route::get('/orders/create', [AdminOrderController::class, 'create'])->name('orders.create');
            Route::post('/orders', [AdminOrderController::class, 'store'])->name('orders.store');
            Route::get('/orders/{order}', [AdminOrderController::class, 'show'])->name('orders.show');
            Route::put('/orders/{order}', [AdminOrderController::class, 'update'])->name('orders.update');
            Route::post('/orders/{order}/status', [AdminOrderController::class, 'updateStatus'])->name('orders.status');
            Route::post('/orders/{order}/payment-status', [AdminOrderController::class, 'updatePaymentStatus'])->name('orders.payment-status');
            Route::post('/orders/{order}/generate-invoice', [AdminOrderController::class, 'generateInvoice'])->name('orders.generate-invoice');
            Route::get('/orders/{order}/invoice', [AdminOrderController::class, 'invoice'])->name('orders.invoice');
        });

        Route::middleware(EnsureUserIsAdmin::class . ':retailers')->group(function () {
            Route::get('/review-retailer', [AdminRetailerReviewController::class, 'index'])->name('reviewretailer');
            Route::get('/review-retailer/create', [AdminRetailerReviewController::class, 'create'])->name('reviewretailer.create');
            Route::post('/review-retailer', [AdminRetailerReviewController::class, 'store'])->name('reviewretailer.store');
            Route::get('/review-retailer/{user}', [AdminRetailerReviewController::class, 'show'])->name('reviewretailer.show');
            Route::match(['put', 'patch', 'post'], '/review-retailer/{user}', [AdminRetailerReviewController::class, 'update'])->name('reviewretailer.update');
            Route::post('/review-retailer/{user}/approve', [AdminRetailerReviewController::class, 'approve'])->name('reviewretailer.approve');
            Route::post('/review-retailer/{user}/reject', [AdminRetailerReviewController::class, 'reject'])->name('reviewretailer.reject');
        });

        Route::middleware(EnsureUserIsAdmin::class . ':customers')->group(function () {
            Route::get('/customers', [AdminCustomerController::class, 'index'])->name('customers');
            Route::get('/customers/{user}', [AdminCustomerController::class, 'show'])->name('customers.show');
            Route::put('/customers/{user}', [AdminCustomerController::class, 'update'])->name('customers.update');
            Route::post('/customers/{user}/toggle-active', [AdminCustomerController::class, 'toggleActive'])->name('customers.toggle-active');

            Route::get('/customer-loyalty', [AdminCustomerLoyaltyController::class, 'index'])->name('customer-loyalty');
            Route::get('/customer-loyalty/customers/{user}', [AdminCustomerLoyaltyController::class, 'customerProgress'])->name('customer-loyalty.progress');
            Route::post('/customer-loyalty/settings', [AdminCustomerLoyaltyController::class, 'updateSettings'])->name('customer-loyalty.settings');
            Route::post('/customer-loyalty/levels', [AdminCustomerLoyaltyController::class, 'storeLevel'])->name('customer-loyalty.levels.store');
            Route::put('/customer-loyalty/levels/{level}', [AdminCustomerLoyaltyController::class, 'updateLevel'])->name('customer-loyalty.levels.update');
            Route::post('/customer-loyalty/levels/{level}/toggle', [AdminCustomerLoyaltyController::class, 'toggleLevel'])->name('customer-loyalty.levels.toggle');
            Route::delete('/customer-loyalty/levels/{level}', [AdminCustomerLoyaltyController::class, 'destroyLevel'])->name('customer-loyalty.levels.destroy');
            Route::post('/customer-loyalty/milestones', [AdminCustomerLoyaltyController::class, 'storeMilestone'])->name('customer-loyalty.milestones.store');
            Route::put('/customer-loyalty/milestones/{milestone}', [AdminCustomerLoyaltyController::class, 'updateMilestone'])->name('customer-loyalty.milestones.update');
            Route::post('/customer-loyalty/milestones/{milestone}/toggle', [AdminCustomerLoyaltyController::class, 'toggleMilestone'])->name('customer-loyalty.milestones.toggle');
            Route::delete('/customer-loyalty/milestones/{milestone}', [AdminCustomerLoyaltyController::class, 'destroyMilestone'])->name('customer-loyalty.milestones.destroy');
        });

        Route::middleware(EnsureUserIsAdmin::class . ':accounts')->group(function () {
            Route::get('/finance', [AdminFinanceController::class, 'overview'])->name('finance.overview');
            Route::get('/finance/accounts', [AdminFinanceController::class, 'accounts'])->name('finance.accounts');
            Route::get('/finance/dues', fn (\Illuminate\Http\Request $r) => app(AdminFinanceController::class)->accounts($r, 'due'))->name('finance.dues');
            Route::get('/finance/advances', fn (\Illuminate\Http\Request $r) => app(AdminFinanceController::class)->accounts($r, 'advance'))->name('finance.advances');
            Route::get('/finance/accounts/{user}', [AdminFinanceController::class, 'showAccount'])->name('finance.accounts.show');
            Route::get('/finance/accounts/{user}/statement', [AdminFinanceController::class, 'statement'])->name('finance.accounts.statement');
            Route::post('/finance/accounts/{user}/adjust', [AdminFinanceController::class, 'adjustAccount'])->name('finance.accounts.adjust');
            Route::get('/finance/receive-payment', [AdminFinanceController::class, 'recordPaymentForm'])->name('finance.payments.create');
            Route::post('/finance/payments', [AdminFinanceController::class, 'storePayment'])->name('finance.payments.store');
            Route::post('/finance/payments/{payment}/confirm', [AdminFinanceController::class, 'confirmPayment'])->name('finance.payments.confirm');
            Route::post('/finance/payments/{payment}/reverse', [AdminFinanceController::class, 'reversePayment'])->name('finance.payments.reverse');
            Route::get('/finance/transactions', [AdminFinanceController::class, 'transactions'])->name('finance.transactions');
            Route::get('/finance/receipts', [AdminFinanceController::class, 'receipts'])->name('finance.receipts');
            Route::get('/finance/receipts/{payment}', [AdminFinanceController::class, 'showReceipt'])->name('finance.receipts.show');
            Route::get('/finance/refunds', [AdminFinanceController::class, 'refunds'])->name('finance.refunds');
            Route::post('/finance/refunds', [AdminFinanceController::class, 'storeRefund'])->name('finance.refunds.store');
            Route::post('/finance/refunds/{refund}/complete', [AdminFinanceController::class, 'completeRefund'])->name('finance.refunds.complete');
        });

        Route::middleware(EnsureUserIsAdmin::class . ':coupons')->group(function () {
            Route::get('/coupons', [AdminCouponController::class, 'index'])->name('coupons.index');
            Route::get('/coupons/create', [AdminCouponController::class, 'create'])->name('coupons.create');
            Route::post('/coupons', [AdminCouponController::class, 'store'])->name('coupons.store');
            Route::get('/coupons/{coupon}/edit', [AdminCouponController::class, 'edit'])->name('coupons.edit');
            Route::put('/coupons/{coupon}', [AdminCouponController::class, 'update'])->name('coupons.update');
            Route::post('/coupons/{coupon}/toggle-active', [AdminCouponController::class, 'toggleActive'])->name('coupons.toggle-active');
            Route::delete('/coupons/{coupon}', [AdminCouponController::class, 'destroy'])->name('coupons.destroy');
        });

        Route::middleware(EnsureUserIsAdmin::class . ':offers')->group(function () {
            Route::get('/offers', [AdminOfferController::class, 'index'])->name('offers.index');
            Route::get('/offers/create', [AdminOfferController::class, 'create'])->name('offers.create');
            Route::post('/offers', [AdminOfferController::class, 'store'])->name('offers.store');
            Route::get('/offers/{offer}/edit', [AdminOfferController::class, 'edit'])->name('offers.edit');
            Route::put('/offers/{offer}', [AdminOfferController::class, 'update'])->name('offers.update');
            Route::post('/offers/{offer}/toggle-active', [AdminOfferController::class, 'toggleActive'])->name('offers.toggle-active');
            Route::delete('/offers/{offer}', [AdminOfferController::class, 'destroy'])->name('offers.destroy');
        });

        Route::middleware(EnsureUserIsAdmin::class . ':settings')->group(function () {
            Route::get('/settings', [AdminSettingsController::class, 'index'])->name('settings');
            Route::post('/settings', [AdminSettingsController::class, 'update'])->name('settings.update');
            Route::post('/settings/business', [AdminSettingsController::class, 'updateBusiness'])->name('settings.business.update');
            Route::post('/settings/delivery', [AdminSettingsController::class, 'updateDelivery'])->name('settings.delivery.update');
        });

        Route::middleware(EnsureUserIsAdmin::class . ':banners')->group(function () {
            Route::get('/banners', [AdminBannerController::class, 'index'])->name('banners.index');
            Route::get('/banners/create', [AdminBannerController::class, 'create'])->name('banners.create');
            Route::post('/banners', [AdminBannerController::class, 'store'])->name('banners.store');
            Route::get('/banners/{banner}/edit', [AdminBannerController::class, 'edit'])->name('banners.edit');
            Route::match(['put', 'patch', 'post'], '/banners/{banner}', [AdminBannerController::class, 'update'])->name('banners.update');
            Route::post('/banners/{banner}/toggle-active', [AdminBannerController::class, 'toggleActive'])->name('banners.toggle-active');
            Route::delete('/banners/{banner}', [AdminBannerController::class, 'destroy'])->name('banners.destroy');
        });

        Route::middleware(EnsureUserIsAdmin::class . ':staff')->group(function () {
            Route::get('/staff', [AdminStaffController::class, 'index'])->name('staff.index');
            Route::get('/staff/create', [AdminStaffController::class, 'create'])->name('staff.create');
            Route::post('/staff', [AdminStaffController::class, 'store'])->name('staff.store');
            Route::get('/staff/{staff}/edit', [AdminStaffController::class, 'edit'])->name('staff.edit');
            Route::put('/staff/{staff}', [AdminStaffController::class, 'update'])->name('staff.update');
            Route::post('/staff/{staff}/toggle-active', [AdminStaffController::class, 'toggleActive'])->name('staff.toggle-active');
            Route::delete('/staff/{staff}', [AdminStaffController::class, 'destroy'])->name('staff.destroy');
        });
    });

// Retailer Routes
Route::middleware(['auth', 'verified', EnsureUserIsRetailer::class])
    ->prefix('retailer')
    ->name('retailer.')
    ->group(function () {
        Route::get('/dashboard', [RetailerController::class, 'dashboard'])->name('dashboard');
        Route::get('/quick-order', [RetailerController::class, 'quickOrder'])->name('quick-order');
        Route::post('/quick-order', [RetailerController::class, 'storeQuickOrder'])->name('quick-order.store');
        Route::post('/quick-order/cart', [RetailerController::class, 'syncQuickCart'])->name('quick-order.cart.sync');
        Route::post('/quick-order/apply-coupon', [RetailerController::class, 'applyQuickCoupon'])->name('quick-order.apply-coupon');
        Route::post('/quick-order/preview-offer', [RetailerController::class, 'previewQuickOffer'])->name('quick-order.preview-offer');
        Route::post('/quick-order/razorpay', [RetailerController::class, 'createQuickRazorpayOrder'])->name('quick-order.razorpay');
        Route::get('/orders', [RetailerController::class, 'orders'])->name('orders');
        Route::get('/addresses', [RetailerController::class, 'addresses'])->name('addresses');
        Route::get('/wishlist', [RetailerController::class, 'wishlist'])->name('wishlist');
        Route::get('/profile', [RetailerController::class, 'profile'])->name('profile');
        Route::get('/kyc', [RetailerController::class, 'kyc'])->name('kyc');
    });






    Route::middleware(['auth', 'verified', EnsureUserIsAdmin::class . ':staff'])
        ->prefix('artisan')
        ->group(function () {
        $artisanCommands = [
            'migrate' => [
                'label' => '🚀 php artisan migrate',
                'command' => 'migrate',
                'params' => ['--force' => true],
                'buttonClass' => '',
                'color' => '#38bdf8',
                'title' => '🚀 php artisan migrate Output:',
                'fallback' => 'Migrations ran successfully. Nothing to migrate.',
            ],
            'migrate-fresh' => [
                'label' => '🔄 migrate:fresh',
                'command' => 'migrate:fresh',
                'params' => ['--force' => true],
                'buttonClass' => 'btn-danger',
                'color' => '#ef4444',
                'title' => '🔄 php artisan migrate:fresh Output:',
                'fallback' => 'Database refreshed successfully.',
                'confirm' => 'WARNING: This will drop ALL database tables and re-run migrations (without seeding). Are you sure?',
            ],
            'migrate-fresh-seed' => [
                'label' => '⚠️ migrate:fresh --seed',
                'command' => 'migrate:fresh',
                'params' => ['--seed' => true, '--force' => true],
                'buttonClass' => 'btn-danger',
                'color' => '#ef4444',
                'title' => '⚠️ php artisan migrate:fresh --seed Output:',
                'fallback' => 'Database refreshed and seeded successfully.',
                'confirm' => 'WARNING: This will drop ALL database tables and re-seed everything. Are you sure you want to proceed?',
            ],
            'optimize-clear' => [
                'label' => '🧹 optimize:clear',
                'command' => 'optimize:clear',
                'params' => [],
                'buttonClass' => 'btn-warning',
                'color' => '#f59e0b',
                'title' => '🧹 php artisan optimize:clear Output:',
                'fallback' => 'All caches cleared successfully.',
            ],
            'cache-clear' => [
                'label' => '⚡ cache:clear',
                'command' => 'cache:clear',
                'params' => [],
                'buttonClass' => 'btn-warning',
                'color' => '#f59e0b',
                'title' => '⚡ php artisan cache:clear Output:',
                'fallback' => 'Cache cleared successfully.',
            ],
            'route-clear' => [
                'label' => '🛣️ route:clear',
                'command' => 'route:clear',
                'params' => [],
                'buttonClass' => '',
                'color' => '#38bdf8',
                'title' => '🛣️ php artisan route:clear Output:',
                'fallback' => 'Route cache cleared successfully.',
            ],
            'config-clear' => [
                'label' => '⚙️ config:clear',
                'command' => 'config:clear',
                'params' => [],
                'buttonClass' => '',
                'color' => '#38bdf8',
                'title' => '⚙️ php artisan config:clear Output:',
                'fallback' => 'Config cache cleared successfully.',
            ],
            'storage-link' => [
                'label' => '🔗 storage:link',
                'command' => 'storage:link',
                'params' => [],
                'buttonClass' => 'btn-success',
                'color' => '#10b981',
                'title' => '🔗 php artisan storage:link Output:',
                'fallback' => 'Storage link created successfully.',
            ],
        ];

        $renderArtisanOutput = function (string $title, string $color, string $output, string $fallback) {
            return response(
                '<div style="background:#0f172a;color:#f8fafc;padding:30px;min-height:100vh;font-family:system-ui;">'
                . '<div style="max-width:700px;margin:0 auto;">'
                . '<h2 style="color:' . $color . ';">' . e($title) . '</h2>'
                . '<pre style="background:#1e293b;color:#4ade80;padding:16px;border-radius:8px;border:1px solid #334155;font-family:monospace;white-space:pre-wrap;">' . e($output ?: $fallback) . '</pre>'
                . '<br><a href="/artisan" style="color:#38bdf8;text-decoration:none;font-weight:bold;">← Back to Artisan Tools</a>'
                . '</div></div>'
            );
        };

        Route::get('/', function () use ($artisanCommands) {
            $csrf = e(csrf_token());
            $buttons = '';

            foreach ($artisanCommands as $slug => $cfg) {
                $onsubmit = isset($cfg['confirm']) ? ' onsubmit="return confirm(\'' . e($cfg['confirm']) . '\')"' : '';
                $cls = trim('btn ' . ($cfg['buttonClass'] ?? ''));
                $buttons .= '<form method="POST" action="/artisan/' . e($slug) . '"' . $onsubmit . '>'
                    . '<input type="hidden" name="_token" value="' . $csrf . '">'
                    . '<button type="submit" class="' . $cls . '">' . e($cfg['label']) . '</button>'
                    . '</form>';
            }

            $html = <<<HTML
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Newbie Service - Artisan Tools</title>
    <style>
        body { font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #f8fafc; padding: 40px 20px; margin: 0; }
        .container { max-width: 680px; margin: 0 auto; background: #1e293b; border-radius: 12px; padding: 24px; border: 1px solid #334155; box-shadow: 0 10px 25px rgba(0,0,0,0.3); }
        h1 { margin-top: 0; font-size: 20px; color: #38bdf8; display: flex; align-items: center; gap: 8px; }
        p { color: #94a3b8; font-size: 14px; line-height: 1.5; }
        .btn-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 24px; }
        .btn-grid form { margin: 0; }
        button.btn { width: 100%; display: flex; align-items: center; justify-content: center; text-align: center; background: #2563eb; color: white; padding: 14px 12px; border-radius: 8px; font-weight: 700; font-size: 13px; transition: 0.2s; border: 1px solid rgba(255,255,255,0.1); cursor: pointer; }
        button.btn:hover { background: #1d4ed8; transform: translateY(-1px); }
        button.btn-danger { background: #dc2626; }
        button.btn-danger:hover { background: #b91c1c; }
        button.btn-warning { background: #d97706; color: #ffffff; }
        button.btn-warning:hover { background: #b45309; }
        button.btn-success { background: #059669; }
        button.btn-success:hover { background: #047857; }
        .footer { margin-top: 24px; text-align: center; color: #64748b; font-size: 12px; }
    </style>
</head>
<body>
    <div class="container">
        <h1>🛠️ Newbie Service - Artisan Utilities</h1>
        <p>Click any action below to safely execute the Artisan command directly from the browser.</p>
        <div class="btn-grid">{$buttons}</div>
        <div class="footer">Newbie Service Environment (Admin Only)</div>
    </div>
</body>
</html>
HTML;

            return response($html)->header('Content-Type', 'text/html');
        });

        foreach ($artisanCommands as $slug => $cfg) {
            Route::post("/{$slug}", function () use ($cfg, $renderArtisanOutput) {
                Artisan::call($cfg['command'], $cfg['params']);

                return $renderArtisanOutput($cfg['title'], $cfg['color'], Artisan::output(), $cfg['fallback']);
            });
        }
    });