<?php

namespace App\Enums;

enum PaymentScope: string
{
    case ORDER = 'ORDER';
    case PAY_LATER = 'PAY_LATER';
}
