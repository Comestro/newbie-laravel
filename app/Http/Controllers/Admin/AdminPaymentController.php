<?php

namespace App\Http\Controllers\Admin;

use App\Actions\RecordPaymentAction;
use App\Enums\PaymentMethod;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreCashPaymentRequest;
use App\Models\Order;
use App\Models\RetailerProfile;
use Illuminate\Http\RedirectResponse;

class AdminPaymentController extends Controller
{
    public function store(StoreCashPaymentRequest $request, RecordPaymentAction $recordPaymentAction): RedirectResponse
    {
        $validated = $request->validated();
        $profile = RetailerProfile::query()->findOrFail($validated['retailer_profile_id']);
        $order = ! empty($validated['order_id'])
            ? Order::query()->find($validated['order_id'])
            : null;

        $method = PaymentMethod::from($validated['method'] ?? PaymentMethod::CASH->value);

        $payment = $recordPaymentAction->execute(
            retailerProfile: $profile,
            amount: (float) $validated['amount'],
            method: $method,
            order: $order,
            recordedBy: $request->user(),
            referenceNumber: $validated['reference_number'] ?? null,
            notes: $validated['notes'] ?? null,
        );

        $coinsEarned = (int) $payment->coinTransactions->sum('coins');
        $updatedBalance = number_format((float) $payment->retailerProfile->current_balance, 2);
        $coinText = $coinsEarned > 0 ? " +{$coinsEarned} coins awarded." : '';

        return back()->with(
            'success',
            'Recorded ₹'.number_format((float) $payment->amount, 2)." ({$method->label()}) for {$profile->shop_name}. Balance: ₹{$updatedBalance}.{$coinText}"
        );
    }
}
