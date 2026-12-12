<?php

namespace App\Enums;

enum LedgerSourceType: string
{
    case Order = 'ORDER';
    case Payment = 'PAYMENT';
    case Adjustment = 'ADJUSTMENT';
    case Refund = 'REFUND';
}
