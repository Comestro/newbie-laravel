<?php

namespace App\Enums;

enum LedgerEntryType: string
{
    case Debit = 'DEBIT';
    case Credit = 'CREDIT';
}
