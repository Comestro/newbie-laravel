<?php

namespace App\Enums;

enum RefundDestination: string
{
    case PAY_LATER_CREDIT = 'PAY_LATER_CREDIT';
    case LOYALTY_POINTS = 'LOYALTY_POINTS';
    case PAY_LATER_REVERSAL = 'PAY_LATER_REVERSAL';
    case ORIGINAL_PAYMENT_METHOD = 'ORIGINAL_PAYMENT_METHOD';
    case NONE = 'NONE';
}
