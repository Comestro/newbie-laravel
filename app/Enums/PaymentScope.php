<?php

namespace App\Enums;

enum PaymentScope: string
{
    case ORDER = 'ORDER';
    case ACCOUNT = 'ACCOUNT';
}
