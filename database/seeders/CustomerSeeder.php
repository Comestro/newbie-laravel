<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\Address;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class CustomerSeeder extends Seeder
{
    public function run(): void
    {
        $password = Hash::make('password');

        $customers = [
            [
                'name' => 'Aarav Singh',
                'email' => 'aarav.singh@example.com',
                'phone' => '9801122334',
                'is_member' => true,
                'loyalty_points' => 420,
                'line1' => 'House 24, Kankarbagh Main Road',
                'line2' => 'Near Kendriya Vidyalaya',
                'city' => 'Patna',
                'state' => 'Bihar',
                'pincode' => '800020',
            ],
            [
                'name' => 'Neha Kumari',
                'email' => 'neha.kumari@example.com',
                'phone' => '9801122335',
                'is_member' => true,
                'loyalty_points' => 180,
                'line1' => 'Flat 302, Shanti Niketan Apartment',
                'line2' => 'Bailey Road, Raja Bazar',
                'city' => 'Patna',
                'state' => 'Bihar',
                'pincode' => '800014',
            ],
            [
                'name' => 'Rohan Mishra',
                'email' => 'rohan.mishra@example.com',
                'phone' => '9801122336',
                'is_member' => false,
                'loyalty_points' => 60,
                'line1' => 'Tilkamanjhi Chowk',
                'line2' => 'Opposite Bus Stand',
                'city' => 'Bhagalpur',
                'state' => 'Bihar',
                'pincode' => '812001',
            ],
            [
                'name' => 'Pooja Jha',
                'email' => 'pooja.jha@example.com',
                'phone' => '9801122337',
                'is_member' => true,
                'loyalty_points' => 750,
                'line1' => 'Mithanpura Road, Lane 3',
                'line2' => 'Near Pani Tanki',
                'city' => 'Muzaffarpur',
                'state' => 'Bihar',
                'pincode' => '842002',
            ],
            [
                'name' => 'Deepak Raj',
                'email' => 'deepak.raj@example.com',
                'phone' => '9801122338',
                'is_member' => false,
                'loyalty_points' => 0,
                'line1' => 'AP Colony, Near Gandhi Maidan',
                'line2' => 'Block B, Quarter 12',
                'city' => 'Gaya',
                'state' => 'Bihar',
                'pincode' => '823001',
            ],
        ];

        foreach ($customers as $data) {
            $user = User::firstOrCreate(
                ['email' => $data['email']],
                [
                    'name' => $data['name'],
                    'phone' => $data['phone'],
                    'password' => $password,
                    'role' => UserRole::USER,
                    'is_active' => true,
                    'is_member' => $data['is_member'],
                    'loyalty_points' => $data['loyalty_points'],
                    'membership_paid_at' => $data['is_member'] ? now()->subDays(15) : null,
                    'membership_expires_at' => $data['is_member'] ? now()->addDays(350) : null,
                    'email_verified_at' => now(),
                ]
            );

            if ($user->addresses()->doesntExist()) {
                Address::create([
                    'user_id' => $user->id,
                    'label' => 'Home',
                    'phone' => $data['phone'],
                    'line1' => $data['line1'],
                    'line2' => $data['line2'],
                    'city' => $data['city'],
                    'state' => $data['state'],
                    'pincode' => $data['pincode'],
                    'is_default' => true,
                ]);
            }
        }
    }
}
