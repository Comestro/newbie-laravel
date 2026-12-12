<?php

namespace App\Enums;

enum PaymentMethod: string
{
    case CASH = 'CASH';
    case COD = 'COD';
    case ONLINE = 'ONLINE';
    case UPI = 'UPI';
    case CARD = 'CARD';
    case BANK_TRANSFER = 'BANK_TRANSFER';

    public function isCash(): bool
    {
        return $this === self::CASH || $this === self::COD;
    }

    public function label(): string
    {
        return match ($this) {
            self::CASH => 'Cash',
            self::COD => 'Cash on Delivery',
            self::UPI => 'UPI',
            self::BANK_TRANSFER => 'Bank Transfer',
            self::CARD => 'Card',
            self::ONLINE => 'Online',
        };
    }
}
