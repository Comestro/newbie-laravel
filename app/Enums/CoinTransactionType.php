<?php

namespace App\Enums;

enum CoinTransactionType: string
{
    case Earned = 'EARNED';
    case Bonus = 'BONUS';
    case Redeemed = 'REDEEMED';
}
