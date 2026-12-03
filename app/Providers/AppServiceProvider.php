<?php

namespace App\Providers;

use Carbon\CarbonImmutable;
use Illuminate\Auth\Events\Login;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();
        $this->configureMailFromSettings();

        RateLimiter::for('password-otp-send', function (Request $request) {
            $email = strtolower(trim((string) $request->input('email')));
            return Limit::perMinute(6)->by($email . '|' . $request->ip());
        });

        RateLimiter::for('password-otp-verify', function (Request $request) {
            $email = strtolower(trim((string) $request->input('email')));
            return Limit::perMinute(10)->by($email . '|' . $request->ip());
        });

        Event::listen(Login::class, function (Login $event) {
            $sessionWishlistVariants = (array) session()->pull('wishlist_variants', []);
            if (!empty($sessionWishlistVariants)) {
                $variants = \App\Models\ProductVariant::whereIn('id', $sessionWishlistVariants)->get();
                foreach ($variants as $variant) {
                    $event->user->wishlists()->firstOrCreate([
                        'product_id' => $variant->product_id,
                        'product_variant_id' => $variant->id,
                    ]);
                }
            }

            $sessionWishlist = (array) session()->pull('wishlist', []);
            foreach ($sessionWishlist as $productId) {
                $event->user->wishlists()->firstOrCreate([
                    'product_id' => $productId,
                ]);
            }

            \App\Models\Cart::mergeSessionCartFor($event->user);
        });
    }

    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null
        );
    }

    protected function configureMailFromSettings(): void
    {
        try {
            if (!Schema::hasTable('settings')) {
                return;
            }

            $mailSettings = \App\Models\Setting::whereIn('key', ['store_email', 'store_name'])
                ->pluck('value', 'key');

            if (!empty($mailSettings['store_email'])) {
                config(['mail.from.address' => $mailSettings['store_email']]);
            }

            if (!empty($mailSettings['store_name'])) {
                config(['mail.from.name' => $mailSettings['store_name']]);
            }
        } catch (\Throwable) {
            // Ignore during early boot / before database is initialized
        }
    }
}
