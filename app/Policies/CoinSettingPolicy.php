<?php

namespace App\Policies;

use App\Models\CoinSetting;
use App\Models\User;

class CoinSettingPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAdminPermission('products') || $user->hasAdminPermission('settings');
    }

    public function update(User $user, CoinSetting $coinSetting): bool
    {
        return $user->hasAdminPermission('products') || $user->hasAdminPermission('settings');
    }
}
