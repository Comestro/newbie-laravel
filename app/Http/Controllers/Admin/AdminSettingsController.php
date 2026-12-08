<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdminSettingsController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Admin/Settings/Index', [
            'settings' => Setting::getLoyaltyConfig(),
            'business' => Setting::getBusinessConfig(),
            'delivery' => Setting::getDeliveryConfig(),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'membership_fee' => 'required|numeric|min:0',
            'membership_bonus_points' => 'required|integer|min:0',
            'points_per_rupee' => 'required|integer|min:1',
            'require_membership_for_order' => 'required|boolean',
            'membership_required_for' => 'nullable|in:both,retailer',
            'earn_points_on_order' => 'required|boolean',
            'points_per_100_rupees' => 'required|integer|min:0',
            'shopping_levels_enabled' => 'nullable|boolean',
            'level_up_rewards_enabled' => 'nullable|boolean',
            'milestone_rewards_enabled' => 'nullable|boolean',
        ]);

        if (empty($validated['membership_required_for'])) {
            unset($validated['membership_required_for']);
        }

        foreach ($validated as $key => $value) {
            Setting::setValue($key, $value);
        }

        return back()->with('success', 'Membership & loyalty settings updated.');
    }

    public function updateBusiness(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'store_name' => 'required|string|max:255',
            'store_proprietor' => 'nullable|string|max:255',
            'store_email' => 'required|email|max:255',
            'store_phone' => ['nullable', 'string', 'regex:/^(?:\+?91[\s\-]?)?[6-9]\d{4}[\s\-]?\d{5}$/'],
            'store_gstin' => ['nullable', 'string', 'regex:/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i'],
            'store_pan' => ['nullable', 'string', 'regex:/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/i'],
            'store_address' => 'nullable|string|max:500',
        ]);

        $normalized = [
            'store_name' => trim($validated['store_name']),
            'store_proprietor' => trim((string) ($validated['store_proprietor'] ?? '')),
            'store_email' => trim($validated['store_email']),
            'store_phone' => trim((string) ($validated['store_phone'] ?? '')),
            'store_gstin' => strtoupper(trim((string) ($validated['store_gstin'] ?? ''))),
            'store_pan' => strtoupper(trim((string) ($validated['store_pan'] ?? ''))),
            'store_address' => trim((string) ($validated['store_address'] ?? '')),
        ];

        foreach ($normalized as $key => $value) {
            Setting::setValue($key, $value);
        }

        if ($normalized['store_email'] !== '') {
            config(['mail.from.address' => $normalized['store_email']]);
        }
        if ($normalized['store_name'] !== '') {
            config(['mail.from.name' => $normalized['store_name']]);
        }

        return back()->with('success', 'Business & tax details updated.');
    }

    public function updateDelivery(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'delivery_charge_enabled' => 'required|boolean',
            'delivery_charge_amount' => 'required|numeric|min:0',
            'free_delivery_min_order' => 'required|numeric|min:0',
        ]);

        foreach ($validated as $key => $value) {
            Setting::setValue($key, $value);
        }

        return back()->with('success', 'Delivery charge settings updated.');
    }
}

