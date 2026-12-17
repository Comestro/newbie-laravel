<?php

namespace App\Enums;

enum PaymentPurpose: string
{
    case ORDER_CHECKOUT = 'order_checkout';
    case QUICK_ORDER = 'quick_order';
    case PAY_LATER_REPAYMENT = 'pay_later_repayment';
    case LOYALTY_TOPUP = 'loyalty_topup';
    case MEMBERSHIP_PURCHASE = 'membership_purchase';

    public function scope(): PaymentScope
    {
        return match ($this) {
            self::ORDER_CHECKOUT, self::QUICK_ORDER => PaymentScope::ORDER,
            self::PAY_LATER_REPAYMENT => PaymentScope::PAY_LATER,
            self::LOYALTY_TOPUP => PaymentScope::LOYALTY_TOPUP,
            self::MEMBERSHIP_PURCHASE => PaymentScope::MEMBERSHIP,
        };
    }
}
