<?php

namespace App\Http\Controllers\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Mail\KycStatusMail;
use App\Mail\WelcomeMail;
use App\Models\Address;
use App\Models\RetailerProfile;
use App\Models\User;
use App\Notifications\KycStatusNotification;
use App\Services\ImageKitService;
use App\Services\PayLaterService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminRetailerReviewController extends Controller
{
    private function formatApplicant(RetailerProfile $profile, bool $maskAadhaar = false): array
    {
        $aadhaar = $profile->aadhaar_card;
        if ($maskAadhaar && is_string($aadhaar) && strlen($aadhaar) >= 4) {
            $aadhaar = 'XXXX-XXXX-'.substr($aadhaar, -4);
        }

        $front = $profile->aadhaar_card_front;
        if (is_string($front) && str_starts_with($front, 'private://')) {
            $front = route('kyc.document', ['profile' => $profile->id, 'side' => 'front']);
        }

        $back = $profile->aadhaar_card_back;
        if (is_string($back) && str_starts_with($back, 'private://')) {
            $back = route('kyc.document', ['profile' => $profile->id, 'side' => 'back']);
        }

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
            'aadhaar_card' => $aadhaar,
            'aadhaar_front' => $front,
            'aadhaar_back' => $back,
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
            ->map(fn ($profile) => $this->formatApplicant($profile, maskAadhaar: true));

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
            'payLaterSummary' => app(PayLaterService::class)->getSummary($user),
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
            'rejection_reason' => ucfirst(trim((string) $reason)),
        ]);

        $this->sendKycStatusMail($user, 'REJECTED', $profile?->shop_name, $reason);

        return back()->with('success', "Application for {$user->name} was rejected.");
    }

    public function create(): Response
    {
        return Inertia::render('Admin/ReviewRetailerCreate');
    }

    public function store(Request $request, ImageKitService $imageKitService): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|min:2|max:100',
            'email' => 'required|email|max:255|unique:users,email',
            'phone' => ['required', 'string', 'regex:/^[6-9]\d{9}$/'],
            'password' => 'required|string|min:6|max:100',
            'shop_name' => 'required|string|max:255',
            'line1' => 'required|string|max:255',
            'line2' => 'nullable|string|max:255',
            'city' => 'required|string|max:100',
            'state' => 'required|string|max:100',
            'pincode' => 'required|string|size:6',
            'gst_number' => 'nullable|string|max:20',
            'aadhaar_card' => 'nullable|string|size:12',
            'shop_image' => 'nullable|image|max:4096',
            'aadhaar_front' => 'nullable|image|max:4096',
            'aadhaar_back' => 'nullable|image|max:4096',
            'verify_immediately' => 'nullable|boolean',
        ]);

        $verifyImmediately = (bool) ($validated['verify_immediately'] ?? false);

        $line1 = Str::title(trim($validated['line1']));
        $line2 = ! empty($validated['line2']) ? Str::title(trim($validated['line2'])) : null;
        $city = Str::title(trim($validated['city']));
        $state = Str::title(trim($validated['state']));
        $pincode = trim($validated['pincode']);
        $shopAddress = $line1.($line2 ? ", {$line2}" : '').", {$city}, {$state} - {$pincode}";

        [$user, $profile] = DB::transaction(function () use ($validated, $verifyImmediately, $shopAddress, $line1, $line2, $city, $state, $pincode) {
            $user = User::create([
                'name' => Str::title(trim($validated['name'])),
                'email' => trim($validated['email']),
                'phone' => ! empty($validated['phone']) ? trim($validated['phone']) : null,
                'password' => $validated['password'],
                'role' => UserRole::RETAILER,
                'is_active' => true,
            ]);
            $user->forceFill(['email_verified_at' => now()])->save();

            $profile = RetailerProfile::create([
                'user_id' => $user->id,
                'shop_name' => Str::title(trim($validated['shop_name'])),
                'shop_address' => $shopAddress,
                'gst_number' => ! empty($validated['gst_number']) ? strtoupper(trim($validated['gst_number'])) : null,
                'aadhaar_card' => ! empty($validated['aadhaar_card']) ? trim($validated['aadhaar_card']) : null,
                'status' => $verifyImmediately ? 'VERIFIED' : 'PENDING',
                'approved_at' => $verifyImmediately ? now() : null,
                'approved_by' => $verifyImmediately ? auth()->id() : null,
            ]);

            if ($line1 && $city && $state && $pincode) {
                Address::create([
                    'user_id' => $user->id,
                    'label' => 'Shop',
                    'line1' => $line1,
                    'line2' => $line2,
                    'city' => $city,
                    'state' => $state,
                    'pincode' => $pincode,
                    'phone' => $user->phone ?? '9876543210',
                    'is_default' => true,
                ]);
            }

            return [$user, $profile];
        });

        $this->queueProfileImages($request, $profile, $imageKitService);

        try {
            Mail::to($user->email)->queue(new WelcomeMail($user));
        } catch (\Throwable $e) {
            Log::warning('Failed to queue welcome email for admin-created retailer: '.$e->getMessage());
        }

        return redirect()->route('admin.reviewretailer')->with('success', "Retailer {$user->name} created successfully.");
    }

    public function update(Request $request, User $user, ImageKitService $imageKitService): RedirectResponse
    {
        $profile = RetailerProfile::where('user_id', $user->id)->firstOrFail();

        if ($request->boolean('document_only')) {
            $request->validate([
                'delete_document' => 'nullable|in:shop_image,aadhaar_front,aadhaar_back',
                'shop_image' => 'nullable|image|max:4096',
                'aadhaar_front' => 'nullable|image|max:4096',
                'aadhaar_back' => 'nullable|image|max:4096',
            ]);

            if ($deleteField = $request->input('delete_document')) {
                $columnMap = [
                    'shop_image' => 'shop_image',
                    'aadhaar_front' => 'aadhaar_card_front',
                    'aadhaar_back' => 'aadhaar_card_back',
                ];
                if (isset($columnMap[$deleteField])) {
                    $profile->update([$columnMap[$deleteField] => null]);
                }

                return back()->with('success', 'Document image deleted successfully.');
            }

            $this->uploadProfileImagesSynchronously($request, $profile, $imageKitService);

            return back()->with('success', 'Document image updated successfully.');
        } else {
            $validated = $request->validate([
                'name' => ['required', 'string', 'min:2', 'max:100', 'regex:/^[\pL\s\.\'\-]+$/u'],
                'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
                'phone' => ['required', 'string', 'regex:/^[6-9]\d{9}$/'],
                'shop_name' => 'required|string|max:255',
                'shop_address' => 'required|string|max:500',
                'gst_number' => 'nullable|string|max:20',
                'aadhaar_card' => 'nullable|string|size:12',
                'shop_image' => 'nullable|image|max:4096',
                'aadhaar_front' => 'nullable|image|max:4096',
                'aadhaar_back' => 'nullable|image|max:4096',
            ]);

            DB::transaction(function () use ($user, $profile, $validated) {
                $user->update([
                    'name' => Str::title(trim($validated['name'])),
                    'email' => trim($validated['email']),
                    'phone' => trim($validated['phone']),
                ]);

                $profile->update([
                    'shop_name' => Str::title(trim($validated['shop_name'])),
                    'shop_address' => trim($validated['shop_address']),
                    'gst_number' => ! empty($validated['gst_number']) ? strtoupper(trim($validated['gst_number'])) : null,
                    'aadhaar_card' => ! empty($validated['aadhaar_card']) ? trim($validated['aadhaar_card']) : null,
                ]);
            });
        }

        $this->queueProfileImages($request, $profile, $imageKitService);

        return back()->with('success', 'Retailer details & KYC updated successfully.');
    }

    private function uploadProfileImagesSynchronously(Request $request, RetailerProfile $profile, ImageKitService $imageKitService): void
    {
        $map = [
            'shop_image' => ['shop_image', '/retailer/shops'],
            'aadhaar_front' => ['aadhaar_card_front', '/retailer/aadhaar'],
            'aadhaar_back' => ['aadhaar_card_back', '/retailer/aadhaar'],
        ];

        $updates = [];
        foreach ($map as $input => [$column, $folder]) {
            if ($request->hasFile($input)) {
                $uploaded = $imageKitService->upload($request->file($input), $folder);
                if (! empty($uploaded['url'])) {
                    $updates[$column] = $uploaded['url'];
                }
            }
        }

        if (! empty($updates)) {
            $profile->update($updates);
        }
    }

    private function queueProfileImages(Request $request, RetailerProfile $profile, ImageKitService $imageKitService): void
    {
        $map = [
            'shop_image' => ['shop_image', '/retailer/shops'],
            'aadhaar_front' => ['aadhaar_card_front', '/retailer/aadhaar'],
            'aadhaar_back' => ['aadhaar_card_back', '/retailer/aadhaar'],
        ];

        foreach ($map as $input => [$column, $folder]) {
            if ($request->hasFile($input)) {
                $imageKitService->queueUpload($request->file($input), RetailerProfile::class, $profile->id, $column, $folder);
            }
        }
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
