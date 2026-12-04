<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Offer;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminOfferController extends Controller
{
    public function index(Request $request): Response
    {
        $search = $request->query('search');

        $offers = Offer::with('category:id,name')
            ->when($search, fn ($q) => $q->where('title', 'like', "%{$search}%"))
            ->latest()
            ->paginate(10)
            ->withQueryString();

        return Inertia::render('Admin/Offers/Index', [
            'offers' => $offers,
            'filters' => [
                'search' => $search,
            ],
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Admin/Offers/Form', [
            'categories' => Category::orderBy('name')->get(['id', 'name', 'parent_id']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validateOffer($request);
        Offer::create($validated);

        return redirect()->route('admin.offers.index')->with('success', 'Offer created successfully.');
    }

    public function edit(Offer $offer): Response
    {
        return Inertia::render('Admin/Offers/Form', [
            'offer' => $offer,
            'categories' => Category::orderBy('name')->get(['id', 'name', 'parent_id']),
        ]);
    }

    public function update(Request $request, Offer $offer): RedirectResponse
    {
        $validated = $this->validateOffer($request);
        $offer->update($validated);

        return redirect()->route('admin.offers.index')->with('success', 'Offer updated successfully.');
    }

    public function toggleActive(Offer $offer): RedirectResponse
    {
        $offer->update(['is_active' => !$offer->is_active]);

        return back()->with('success', 'Offer status updated.');
    }

    public function destroy(Offer $offer): RedirectResponse
    {
        $offer->delete();

        return redirect()->route('admin.offers.index')->with('success', 'Offer deleted successfully.');
    }

    private function validateOffer(Request $request): array
    {
        $validated = $request->validate([
            'title' => 'required|string|max:120',
            'description' => 'nullable|string|max:255',
            'badge_text' => 'nullable|string|max:40',
            'type' => 'required|in:PERCENT,FIXED',
            'value' => 'required|numeric|min:0.01',
            'max_discount_amount' => 'nullable|numeric|min:0',
            'min_order_amount' => 'nullable|numeric|min:0',
            'audience' => ['required', Rule::in([
                Offer::AUDIENCE_ALL,
                Offer::AUDIENCE_NEW_USERS,
                Offer::AUDIENCE_CUSTOMERS,
                Offer::AUDIENCE_RETAILERS,
            ])],
            'scope' => ['required', Rule::in([
                Offer::SCOPE_ALL_PRODUCTS,
                Offer::SCOPE_CATEGORY,
            ])],
            'category_id' => [
                'nullable',
                Rule::requiredIf(fn () => $request->input('scope') === Offer::SCOPE_CATEGORY),
                'exists:categories,id',
            ],
            'starts_at' => 'nullable|date',
            'expires_at' => [
                'nullable',
                'date',
                Rule::when($request->filled('starts_at'), ['after_or_equal:starts_at']),
            ],
            'is_active' => 'boolean',
        ]);

        if (($validated['scope'] ?? Offer::SCOPE_ALL_PRODUCTS) !== Offer::SCOPE_CATEGORY) {
            $validated['category_id'] = null;
        }

        if (($validated['type'] ?? 'FIXED') === 'FIXED') {
            $validated['max_discount_amount'] = null;
        }

        $validated['min_order_amount'] = $validated['min_order_amount'] ?? 0;

        return $validated;
    }
}

