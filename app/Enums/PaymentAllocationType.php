<?php

namespace App\Enums;

enum PaymentAllocationType: string
{
    case ALLOCATION = 'ALLOCATION';
    case REVERSAL = 'REVERSAL';
}
