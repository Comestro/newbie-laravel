<?php

namespace App\Http\Controllers\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Mail\KycStatusMail;
use App\Models\RetailerProfile;
use App\Models\User;
use App\Notifications\KycStatusNotification;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Inertia\Inertia;
use Inertia\Response;

class AdminRetailerReviewController extends Controller
{
    private function formatApplicant(RetailerProfile $profile): array
    {
        return [
            'id' => $profile->user->id,
            'profile_id' => $profile->id,
            'name' => $profile->user->name,
            'email' => $profile->user->email,
            'phone' => $profile->user->phone,
            'shop_name' => $profile->shop_name,
            'shop_address' => $profile->shop_address,
            'gst_number' => $profile->gst_number,
            'shop_image' => $profile->shop_image,
            'aadhaar_card' => $profile->aadhaar_card,
            'aadhaar_front' => $profile->aadhaar_card_front,
            'aadhaar_back' => $profile->aadhaar_card_back,
            'apply_status' => $profile->status,
            'status' => $profile->status,
            'rejection_reason' => $profile->rejection_reason,
            'approved_at' => $profile->approved_at,
            'created_at' => $profile->created_at,
            'is_active' => (bool) ($profile->user->is_active ?? true),
            'is_member' => $profile->user->hasActiveMembership(),
            'membership_paid_at' => $profile->user->membership_paid_at,
            'membership_expires_at' => $profile->user->membership_expires_at,
            'loyalty_points' => (int) ($profile->user->loyalty_points ?? 0),
        ];
    }

    public function index(Request $request): Response
    {
        $status = $request->query('status', 'ALL');
        $search = trim((string) $request->query('search', ''));

        $requests = RetailerProfile::with('user')
            ->when($status && $status !== 'ALL', fn ($q) => $q->where('status', $status))
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('shop_name', 'like', "%{$search}%")
                        ->orWhere('gst_number', 'like', "%{$search}%")
                        ->orWhereHas('user', function ($uq) use ($search) {
                            $uq->where('name', 'like', "%{$search}%")
                                ->orWhere('email', 'like', "%{$search}%")
                                ->orWhere('phone', 'like', "%{$search}%");
                        });
                });
            })
            ->latest()
            ->get()
            ->map(fn ($profile) => $this->formatApplicant($profile));

        return Inertia::render('Admin/ReviewRetailer', [
            'requests' => $requests,
            'currentStatus' => $status,
            'filters' => [
                'search' => $search,
            ],
        ]);
    }

    public function show(User $user): Response
    {
        $profile = RetailerProfile::with('user')
            ->where('user_id', $user->id)
            ->firstOrFail();

        $orders = $user->orders()
            ->with('invoice:id,order_id,invoice_number')
            ->withCount('items')
            ->latest()
            ->get();

        $loyaltyTransactions = $user->loyaltyTransactions()
            ->latest()
            ->take(20)
            ->get();

        return Inertia::render('Admin/ReviewRetailerShow', [
            'applicant' => $this->formatApplicant($profile),
            'orders' => $orders,
            'loyaltyTransactions' => $loyaltyTransactions,
        ]);
    }

    public function approve(User $user): RedirectResponse
    {
        $user->update([
            'role' => UserRole::RETAILER,
        ]);

        $profile = RetailerProfile::where('user_id', $user->id)->first();
        RetailerProfile::where('user_id', $user->id)->update([
            'status' => 'VERIFIED',
            'approved_at' => now(),
            'approved_by' => auth()->id(),
            'rejection_reason' => null,
        ]);

        $this->sendKycStatusMail($user, 'VERIFIED', $profile?->shop_name);
        $user->notifySafely(new KycStatusNotification('VERIFIED', $profile?->shop_name));

        return back()->with('success', "{$user->name} has been approved as Retailer.");
    }

    public function reject(Request $request, User $user): RedirectResponse
    {
        $request->validate([
            'reject_reason' => 'required|string|min:5',
        ]);

        $reason = $request->input('reject_reason');

        $user->update([
            'role' => UserRole::USER,
        ]);

        $profile = RetailerProfile::where('user_id', $user->id)->first();
        RetailerProfile::where('user_id', $user->id)->update([
            'status' => 'REJECTED',
            'rejection_reason' => $reason,
        ]);

        $this->sendKycStatusMail($user, 'REJECTED', $profile?->shop_name, $reason);

        return back()->with('success', "Application for {$user->name} was rejected.");
    }

    private function sendKycStatusMail(User $user, string $status, ?string $shopName = null, ?string $rejectionReason = null): void
    {
        if (empty($user->email)) {
            return;
        }

        try {
            Mail::to($user->email)->queue(new KycStatusMail($user, $status, $shopName, $rejectionReason));
        } catch (\Throwable $e) {
            Log::warning('Failed to queue KYC status email', [
                'user_id' => $user->id,
                'status' => $status,
                'error' => $e->getMessage(),
            ]);
        }
    }
}


