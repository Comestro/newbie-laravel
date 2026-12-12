<?php

namespace App\Policies;

use App\Models\RetailerProfile;
use App\Models\User;

class RetailerProfilePolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAdminPermission('retailers');
    }

    public function view(User $user, RetailerProfile $retailerProfile): bool
    {
        if ($user->hasAdminPermission('retailers')) {
            return true;
        }

        return $user->isRetailer() && (int) $retailerProfile->user_id === (int) $user->id;
    }

    public function create(User $user): bool
    {
        return $user->hasAdminPermission('retailers');
    }

    public function update(User $user, RetailerProfile $retailerProfile): bool
    {
        return $user->hasAdminPermission('retailers');
    }

    public function recordPayment(User $user, RetailerProfile $retailerProfile): bool
    {
        return $user->hasAdminPermission('retailers') || $user->hasAdminPermission('orders');
    }

    public function manageMoqs(User $user, RetailerProfile $retailerProfile): bool
    {
        return $user->hasAdminPermission('retailers') || $user->hasAdminPermission('products');
    }

    public function adjustCoins(User $user, RetailerProfile $retailerProfile): bool
    {
        return $user->hasAdminPermission('retailers') || $user->hasAdminPermission('products');
    }
}
