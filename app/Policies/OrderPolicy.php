<?php

namespace App\Policies;

use App\Models\Order;
use App\Models\User;

class OrderPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAdminPermission('orders') || $user->isRetailer();
    }

    public function view(User $user, Order $order): bool
    {
        if ($user->hasAdminPermission('orders')) {
            return true;
        }

        return (int) $order->user_id === (int) $user->id;
    }

    public function create(User $user): bool
    {
        return $user->hasAdminPermission('orders') || $user->isRetailer();
    }

    public function update(User $user, Order $order): bool
    {
        return $user->hasAdminPermission('orders');
    }

    public function transitionStatus(User $user, Order $order): bool
    {
        return $user->hasAdminPermission('orders');
    }
}
