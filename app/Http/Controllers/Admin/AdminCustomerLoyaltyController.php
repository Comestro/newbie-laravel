<?php

namespace App\Http\Controllers\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\LoyaltyLevel;
use App\Models\LoyaltyMilestone;
use App\Models\LoyaltyTransaction;
use App\Models\Setting;
use App\Models\User;
use App\Models\UserLoyaltyLevelHistory;
use App\Services\LifetimeShoppingService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminCustomerLoyaltyController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $levels = LoyaltyLevel::ordered()->get();
        $defaultLevel = $levels->where('is_active', true)
            ->filter(fn (LoyaltyLevel $l) => (float) $l->minimum_lifetime_spending <= 0)
            ->last();

        $customerQuery = User::query()
            ->where('role', UserRole::USER->value)
            ->whereDoesntHave('retailerProfile');

        $totalCustomers = (clone $customerQuery)->count();
        $totalLifetimeShopping = (float) (clone $customerQuery)->sum('lifetime_eligible_spending');

        $levelCounts = (clone $customerQuery)
            ->selectRaw('current_loyalty_level_id, COUNT(*) as total')
            ->groupBy('current_loyalty_level_id')
            ->pluck('total', 'current_loyalty_level_id');

        $unassignedCount = (int) ($levelCounts[''] ?? $levelCounts[null] ?? 0);

        $customersByLevel = $levels->map(function (LoyaltyLevel $level) use ($levelCounts, $defaultLevel, $unassignedCount) {
            $count = (int) ($levelCounts[$level->id] ?? 0);
            if ($defaultLevel && $level->id === $defaultLevel->id) {
                $count += $unassignedCount;
            }

            return [
                'id' => $level->id,
                'name' => $level->name,
                'badge_color' => $level->badge_color,
                'count' => $count,
            ];
        })->values();

        $totalLevelUpPoints = (int) LoyaltyTransaction::where('type', 'LEVEL_UP_REWARD')->sum('points');

        $recentUpgrades = UserLoyaltyLevelHistory::with(['user:id,name,email', 'level:id,name,badge_color', 'qualifyingOrder:id,order_number'])
            ->where('reward_reversed', false)
            ->latest()
            ->take(8)
            ->get();

        $customers = (clone $customerQuery)
            ->with(['currentLoyaltyLevel:id,name,badge_color,minimum_lifetime_spending'])
            ->when($search !== '', fn ($q) => $q->where(function ($sub) use ($search) {
                $sub->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");
            }))
            ->orderByDesc('lifetime_eligible_spending')
            ->orderBy('id')
            ->paginate(10)
            ->withQueryString();

        if ($defaultLevel) {
            $customers->getCollection()->transform(function (User $c) use ($defaultLevel) {
                if (!$c->currentLoyaltyLevel) {
                    $c->setRelation('currentLoyaltyLevel', $defaultLevel);
                }
                return $c;
            });
        }

        return Inertia::render('Admin/CustomerLoyalty/Index', [
            'config' => Setting::getLoyaltyConfig(),
            'levels' => $levels,
            'customers' => $customers,
            'filters' => ['search' => $search],
            'overview' => [
                'total_customers' => $totalCustomers,
                'total_lifetime_shopping' => round($totalLifetimeShopping, 2),
                'total_level_up_points' => $totalLevelUpPoints,
                'customers_by_level' => $customersByLevel,
                'recent_upgrades' => $recentUpgrades,
            ],
        ]);
    }

    public function customerProgress(User $user, LifetimeShoppingService $service): Response
    {
        abort_if($user->role !== UserRole::USER || $user->retailerProfile()->exists(), 404);

        $progress = $service->getUserProgress($user);
        $transactions = $user->loyaltyTransactions()
            ->with(['order:id,order_number', 'loyaltyLevel:id,name', 'loyaltyMilestone:id,name'])
            ->latest()
            ->take(30)
            ->get();

        return Inertia::render('Admin/CustomerLoyalty/CustomerProgress', [
            'customer' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
                'loyalty_points' => (int) $user->loyalty_points,
                'is_active' => (bool) $user->is_active,
            ],
            'progress' => $progress,
            'transactions' => $transactions,
        ]);
    }

    public function updateSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'shopping_levels_enabled' => ['required', 'boolean'],
            'level_up_rewards_enabled' => ['required', 'boolean'],
            'milestone_rewards_enabled' => ['required', 'boolean'],
        ]);

        foreach ($validated as $key => $value) {
            Setting::setValue($key, $value);
        }

        return back()->with('success', 'Customer loyalty level & reward settings updated.');
    }

    public function storeLevel(Request $request, LifetimeShoppingService $service): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:80', Rule::unique('loyalty_levels', 'name')],
            'minimum_lifetime_spending' => ['required', 'numeric', 'min:0', Rule::unique('loyalty_levels', 'minimum_lifetime_spending')],
            'reward_points' => ['required', 'integer', 'min:0'],
            'reward_enabled' => ['boolean'],
            'badge_color' => ['nullable', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'icon' => ['nullable', 'string', 'max:64'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['boolean'],
        ]);

        $slug = Str::slug($validated['name']);
        if (LoyaltyLevel::where('slug', $slug)->exists()) {
            $slug .= '-' . Str::random(4);
        }

        LoyaltyLevel::create([
            'name' => trim($validated['name']),
            'slug' => $slug,
            'minimum_lifetime_spending' => $validated['minimum_lifetime_spending'],
            'reward_points' => (int) $validated['reward_points'],
            'reward_enabled' => (bool) ($validated['reward_enabled'] ?? true),
            'badge_color' => ($validated['badge_color'] ?? null) ?: '#7c3aed',
            'icon' => ($validated['icon'] ?? null) ?: null,
            'sort_order' => (int) ($validated['sort_order'] ?? 0),
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        $service->reconcileCustomerLevels();

        return back()->with('success', 'Shopping level created.');
    }

    public function updateLevel(Request $request, LoyaltyLevel $level, LifetimeShoppingService $service): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:80', Rule::unique('loyalty_levels', 'name')->ignore($level->id)],
            'minimum_lifetime_spending' => ['required', 'numeric', 'min:0', Rule::unique('loyalty_levels', 'minimum_lifetime_spending')->ignore($level->id)],
            'reward_points' => ['required', 'integer', 'min:0'],
            'reward_enabled' => ['boolean'],
            'badge_color' => ['nullable', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'icon' => ['nullable', 'string', 'max:64'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['boolean'],
        ]);

        $slug = Str::slug($validated['name']);
        if (LoyaltyLevel::where('slug', $slug)->where('id', '!=', $level->id)->exists()) {
            $slug .= '-' . $level->id;
        }

        $level->update([
            'name' => trim($validated['name']),
            'slug' => $slug,
            'minimum_lifetime_spending' => $validated['minimum_lifetime_spending'],
            'reward_points' => (int) $validated['reward_points'],
            'reward_enabled' => (bool) ($validated['reward_enabled'] ?? $level->reward_enabled),
            'badge_color' => ($validated['badge_color'] ?? null) ?: $level->badge_color,
            'icon' => ($validated['icon'] ?? null) ?: null,
            'sort_order' => (int) ($validated['sort_order'] ?? $level->sort_order),
            'is_active' => (bool) ($validated['is_active'] ?? $level->is_active),
        ]);

        $service->reconcileCustomerLevels();

        return back()->with('success', 'Shopping level updated.');
    }

    public function toggleLevel(LoyaltyLevel $level, LifetimeShoppingService $service): RedirectResponse
    {
        $level->update(['is_active' => !$level->is_active]);
        $service->reconcileCustomerLevels();

        return back()->with('success', 'Shopping level status updated.');
    }

    public function destroyLevel(LoyaltyLevel $level): RedirectResponse
    {
        $inUse = User::where('current_loyalty_level_id', $level->id)->exists()
            || $level->histories()->exists();

        if ($inUse) {
            return back()->with('error', 'Cannot delete a level assigned to customers or level history. Deactivate it instead.');
        }

        $level->delete();

        return back()->with('success', 'Shopping level deleted.');
    }

    public function storeMilestone(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'spending_threshold' => ['required', 'numeric', 'min:1', Rule::unique('loyalty_milestones', 'spending_threshold')],
            'reward_points' => ['required', 'integer', 'min:0'],
            'is_active' => ['boolean'],
        ]);

        LoyaltyMilestone::create([
            'name' => trim($validated['name']),
            'spending_threshold' => $validated['spending_threshold'],
            'reward_points' => (int) $validated['reward_points'],
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        return back()->with('success', 'Shopping milestone created.');
    }

    public function updateMilestone(Request $request, LoyaltyMilestone $milestone): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'spending_threshold' => ['required', 'numeric', 'min:1', Rule::unique('loyalty_milestones', 'spending_threshold')->ignore($milestone->id)],
            'reward_points' => ['required', 'integer', 'min:0'],
            'is_active' => ['boolean'],
        ]);

        $milestone->update([
            'name' => trim($validated['name']),
            'spending_threshold' => $validated['spending_threshold'],
            'reward_points' => (int) $validated['reward_points'],
            'is_active' => (bool) ($validated['is_active'] ?? $milestone->is_active),
        ]);

        return back()->with('success', 'Shopping milestone updated.');
    }

    public function toggleMilestone(LoyaltyMilestone $milestone): RedirectResponse
    {
        $milestone->update(['is_active' => !$milestone->is_active]);

        return back()->with('success', 'Shopping milestone status updated.');
    }

    public function destroyMilestone(LoyaltyMilestone $milestone): RedirectResponse
    {
        if ($milestone->userAchievements()->exists()) {
            return back()->with('error', 'Cannot delete a milestone already achieved by customers. Deactivate it instead.');
        }

        $milestone->delete();

        return back()->with('success', 'Shopping milestone deleted.');
    }
}
