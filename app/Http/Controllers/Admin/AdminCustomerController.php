<?php

namespace App\Http\Controllers\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\PayLaterService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdminCustomerController extends Controller
{
    public function index(Request $request): Response
    {
        $search = $request->query('search');
        $active = $request->query('active');

        $customers = User::query()
            ->where('role', UserRole::USER->value)
            ->whereDoesntHave('retailerProfile')
            ->when($search, fn ($q) => $q->where(function ($sub) use ($search) {
                $sub->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");
            }))
            ->when($active !== null && $active !== '', fn ($q) => $q->where('is_active', (bool) $active))
            ->latest()
            ->paginate(10)
            ->withQueryString();

        return Inertia::render('Admin/Customers', [
            'customers' => $customers,
            'filters' => [
                'search' => $search,
                'active' => $active,
            ],
        ]);
    }

    public function show(User $user): Response
    {
        abort_if($user->isAdmin() || $user->isStaff(), 404);
        $user->load('addresses');
        $user->is_member = $user->hasActiveMembership();
        $orders = $user->orders()
            ->with('invoice:id,order_id,invoice_number')
            ->withCount('items')
            ->latest()
            ->get();

        $loyaltyTransactions = $user->loyaltyTransactions()
            ->latest()
            ->take(20)
            ->get();

        return Inertia::render('Admin/CustomerShow', [
            'customer' => $user,
            'orders' => $orders,
            'loyaltyTransactions' => $loyaltyTransactions,
            'payLaterSummary' => app(PayLaterService::class)->getSummary($user),
        ]);
    }

    public function update(Request $request, User $user): RedirectResponse
    {
        abort_if($user->isAdmin() || $user->isStaff(), 404);
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email,'.$user->id],
            'phone' => ['nullable', 'string', 'max:20'],
        ]);

        $user->update([
            'name' => $validated['name'],
            'email' => strtolower(trim($validated['email'])),
            'phone' => $validated['phone'] !== null && trim($validated['phone']) !== ''
                ? trim($validated['phone'])
                : null,
        ]);

        return back()->with('success', 'Customer profile updated successfully.');
    }

    public function toggleActive(User $user): RedirectResponse
    {
        abort_if($user->isAdmin() || $user->isStaff(), 404);
        $user->update(['is_active' => ! $user->is_active]);

        return back()->with('success', 'User active status updated.');
    }
}
