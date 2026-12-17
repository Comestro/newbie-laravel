<?php

namespace App\Enums;

enum PaymentMethod: string
{
    case COD = 'COD';
    case ONLINE = 'ONLINE';
    case PAY_LATER = 'PAY_LATER';
    case CASH = 'CASH';
    case UPI = 'UPI';
    case BANK_TRANSFER = 'BANK_TRANSFER';
    case CHEQUE = 'CHEQUE';
    case CARD = 'CARD';
}
