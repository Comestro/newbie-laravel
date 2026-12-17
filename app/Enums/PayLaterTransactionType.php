<?php

namespace App\Enums;

enum PayLaterTransactionType: string
{
    case PURCHASE = 'PURCHASE';
    case PAYMENT = 'PAYMENT';
    case CANCELLATION = 'CANCELLATION';
    case RETURN = 'RETURN';
    case REFUND = 'REFUND';
    case PAYMENT_REVERSAL = 'PAYMENT_REVERSAL';
    case DEBIT_ADJUSTMENT = 'DEBIT_ADJUSTMENT';
    case CREDIT_ADJUSTMENT = 'CREDIT_ADJUSTMENT';

    public function isDebit(): bool
    {
        return match ($this) {
            self::PURCHASE,
            self::REFUND,
            self::PAYMENT_REVERSAL,
            self::DEBIT_ADJUSTMENT => true,
            self::PAYMENT,
            self::CANCELLATION,
            self::RETURN,
            self::CREDIT_ADJUSTMENT => false,
        };
    }

    public function isCredit(): bool
    {
        return !$this->isDebit();
    }
}
