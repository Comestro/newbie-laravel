<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\Address;
use App\Models\RetailerProfile;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class RetailerSeeder extends Seeder
{
    public function run(): void
    {
        $password = Hash::make('password');

        $retailers = [
            [
                'name' => 'Ramesh Kumar',
                'email' => 'ramesh.kirana@example.com',
                'phone' => '9835012456',
                'is_member' => true,
                'loyalty_points' => 2450,
                'membership_paid_at' => now()->subDays(45),
                'membership_expires_at' => now()->addDays(320),
                'shop_name' => 'Maa Durga Kirana & Dairy',
                'gst_number' => '10AABCM4821K1Z5',
                'aadhaar_card' => '482910457812',
                'shop_image' => 'https://ik.imagekit.io/man96/retailer/shops/kirana-mart_YfEy-ky1y1.jpg',
                'status' => 'VERIFIED',
                'approved_at' => now()->subDays(45),
                'line1' => 'Station Road, Near Mahavir Mandir',
                'line2' => 'Shop No. 14, Ground Floor',
                'city' => 'Patna',
                'state' => 'Bihar',
                'pincode' => '800001',
            ],
            [
                'name' => 'Suresh Prasad Yadav',
                'email' => 'suresh.dairy@example.com',
                'phone' => '9431278901',
                'is_member' => true,
                'loyalty_points' => 1820,
                'membership_paid_at' => now()->subDays(22),
                'membership_expires_at' => now()->addDays(343),
                'shop_name' => 'Kisan Fresh Milk & Dairy Parlour',
                'gst_number' => '10AADCK7712M1Z2',
                'aadhaar_card' => '739104825190',
                'shop_image' => 'https://ik.imagekit.io/man96/retailer/shops/dairy-parlour_Ieg233EF6.jpg',
                'status' => 'VERIFIED',
                'approved_at' => now()->subDays(20),
                'line1' => 'Boring Road Crossing',
                'line2' => 'Opp. Alankar Place',
                'city' => 'Patna',
                'state' => 'Bihar',
                'pincode' => '800013',
            ],
            [
                'name' => 'Anil Agarwal',
                'email' => 'anil.supermart@example.com',
                'phone' => '9934561209',
                'is_member' => false,
                'loyalty_points' => 350,
                'membership_paid_at' => null,
                'membership_expires_at' => null,
                'shop_name' => 'Agarwal Super Mart & Provision',
                'gst_number' => '10AABCA9102R1Z8',
                'aadhaar_card' => '619283746501',
                'shop_image' => 'https://ik.imagekit.io/man96/retailer/shops/super-mart_dT8px4xCPs.jpg',
                'status' => 'VERIFIED',
                'approved_at' => now()->subDays(12),
                'line1' => 'Line Bazar Main Market',
                'line2' => 'Near Sadar Hospital Gate',
                'city' => 'Purnia',
                'state' => 'Bihar',
                'pincode' => '854301',
            ],
            [
                'name' => 'Vikash Gupta',
                'email' => 'vikash.beverages@example.com',
                'phone' => '9123456780',
                'is_member' => true,
                'loyalty_points' => 940,
                'membership_paid_at' => now()->subDays(10),
                'membership_expires_at' => now()->addDays(355),
                'shop_name' => 'Gupta Cold Drinks & Beverage Corner',
                'gst_number' => null,
                'aadhaar_card' => '528193047162',
                'shop_image' => 'https://ik.imagekit.io/man96/retailer/shops/beverage-corner_3qxIgtCZk.jpg',
                'status' => 'VERIFIED',
                'approved_at' => now()->subDays(8),
                'line1' => 'Kankarbagh Main Road',
                'line2' => 'Near Kendriya Vidyalaya',
                'city' => 'Patna',
                'state' => 'Bihar',
                'pincode' => '800020',
            ],
            [
                'name' => 'Manoj Kumar Sah',
                'email' => 'manoj.bhandar@example.com',
                'phone' => '9801456321',
                'is_member' => false,
                'loyalty_points' => 0,
                'membership_paid_at' => null,
                'membership_expires_at' => null,
                'shop_name' => 'Annapurna Wholesale Provision Bhandar',
                'gst_number' => '10AAECA5531P1Z4',
                'aadhaar_card' => '847291036451',
                'shop_image' => 'https://ik.imagekit.io/man96/retailer/shops/provision-bhandar_L78b9SGMgW.jpg',
                'status' => 'PENDING',
                'approved_at' => null,
                'line1' => 'Gola Road, Bailey Road',
                'line2' => 'Plot 28, Danapur',
                'city' => 'Patna',
                'state' => 'Bihar',
                'pincode' => '801503',
            ],
            [
                'name' => 'Deepak Verma',
                'email' => 'deepak.verma@example.com',
                'phone' => '9708123490',
                'is_member' => false,
                'loyalty_points' => 0,
                'membership_paid_at' => null,
                'membership_expires_at' => null,
                'shop_name' => 'Verma Daily Needs & General Store',
                'gst_number' => null,
                'aadhaar_card' => '391827465019',
                'shop_image' => 'https://ik.imagekit.io/man96/retailer/shops/kirana-mart_YfEy-ky1y1.jpg',
                'status' => 'REJECTED',
                'rejection_reason' => 'Shop front signage is not clearly visible in the uploaded photo. Please re-upload a clear daytime photo.',
                'approved_at' => null,
                'line1' => 'Zero Mile Chowk, NH-31',
                'line2' => null,
                'city' => 'Bhagalpur',
                'state' => 'Bihar',
                'pincode' => '812001',
            ],
        ];

        foreach ($retailers as $data) {
            $user = User::updateOrCreate(
                ['email' => $data['email']],
                [
                    'name' => $data['name'],
                    'phone' => $data['phone'],
                    'password' => $password,
                    'role' => UserRole::RETAILER,
                    'is_active' => true,
                    'is_member' => $data['is_member'],
                    'loyalty_points' => $data['loyalty_points'],
                    'membership_paid_at' => $data['membership_paid_at'],
                    'membership_expires_at' => $data['membership_expires_at'],
                    'email_verified_at' => now(),
                ]
            );

            $shopAddress = $data['line1']
                .($data['line2'] ? ', '.$data['line2'] : '')
                .', '.$data['city'].', '.$data['state'].' - '.$data['pincode'];

            RetailerProfile::updateOrCreate(
                ['user_id' => $user->id],
                [
                    'shop_name' => $data['shop_name'],
                    'phone' => $data['phone'],
                    'shop_address' => $shopAddress,
                    'gst_number' => $data['gst_number'],
                    'shop_image' => $data['shop_image'],
                    'aadhaar_card' => $data['aadhaar_card'],
                    'status' => $data['status'],
                    'rejection_reason' => $data['rejection_reason'] ?? null,
                    'approved_at' => $data['approved_at'],
                ]
            );

            Address::updateOrCreate(
                ['user_id' => $user->id, 'label' => 'Shop'],
                [
                    'line1' => $data['line1'],
                    'line2' => $data['line2'],
                    'city' => $data['city'],
                    'state' => $data['state'],
                    'pincode' => $data['pincode'],
                    'phone' => $data['phone'],
                    'is_default' => true,
                ]
            );
        }
    }
}
