<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class StaffSeeder extends Seeder
{
    public function run(): void
    {
        $password = Hash::make('password');

        $staffMembers = [
            [
                'name' => 'Priya Sharma',
                'email' => 'staff.orders@newbie.com',
                'phone' => '9876543210',
                'is_active' => true,
                'staff_permissions' => ['dashboard', 'orders', 'customers'],
            ],
            [
                'name' => 'Rahul Verma',
                'email' => 'staff.catalog@newbie.com',
                'phone' => '9876543211',
                'is_active' => true,
                'staff_permissions' => ['dashboard', 'products', 'categories', 'banners'],
            ],
            [
                'name' => 'Amitabh Kumar',
                'email' => 'staff.manager@newbie.com',
                'phone' => '9876543212',
                'is_active' => true,
                'staff_permissions' => ['dashboard', 'orders', 'products', 'retailers', 'coupons'],
            ],
        ];

        foreach ($staffMembers as $data) {
            User::firstOrCreate(
                ['email' => $data['email']],
                [
                    'name' => $data['name'],
                    'phone' => $data['phone'],
                    'password' => $password,
                    'role' => UserRole::STAFF,
                    'staff_permissions' => $data['staff_permissions'],
                    'is_active' => $data['is_active'],
                    'email_verified_at' => now(),
                ]
            );
        }
    }
}

