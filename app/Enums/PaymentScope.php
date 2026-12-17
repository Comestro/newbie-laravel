<?php

namespace App\Enums;

enum PaymentScope: string
{
    case ORDER = 'ORDER';
    case PAY_LATER = 'PAY_LATER';
    case LOYALTY_TOPUP = 'LOYALTY_TOPUP';
    case MEMBERSHIP = 'MEMBERSHIP';
}
