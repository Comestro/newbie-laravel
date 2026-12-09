<?php

namespace App\Actions\Fortify;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Enums\UserRole;
use App\Mail\WelcomeMail;
use App\Models\RetailerProfile;
use App\Models\User;
use App\Notifications\NewUserRegisteredNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Validator;
use Laravel\Fortify\Contracts\CreatesNewUsers;

class CreateNewUser implements CreatesNewUsers
{
    use PasswordValidationRules, ProfileValidationRules;

    /**
     * Validate and create a newly registered user.
     *
     * @param  array<string, string>  $input
     */
    public function create(array $input): User
    {
        Validator::make($input, [
            ...$this->profileRules(),
            'password' => $this->passwordRules(),
            'role' => ['nullable', 'string', 'in:USER,RETAILER'],
            'shop_name' => ['required_if:role,RETAILER', 'nullable', 'string', 'max:255'],
        ], [
            'email.unique' => 'This email is already registered.',
        ])->validate();

        $role = ($input['role'] ?? 'USER') === 'RETAILER' ? UserRole::RETAILER : UserRole::USER;
        $shopName = null;

        $user = DB::transaction(function () use ($input, $role, &$shopName) {
            $user = User::create([
                'name' => $input['name'],
                'email' => $input['email'],
                'password' => $input['password'],
                'role' => $role,
            ]);

            if ($role === UserRole::RETAILER) {
                $shopName = $input['shop_name'] ?? ($user->name . "'s Store");

                RetailerProfile::create([
                    'user_id' => $user->id,
                    'shop_name' => $shopName,
                    'status' => 'PENDING',
                ]);
            }

            return $user;
        });

        NewUserRegisteredNotification::notifyAdmins($user, $shopName);

        try {
            Mail::to($user->email)->queue(new WelcomeMail($user));
        } catch (\Throwable $e) {
            Log::warning('Failed to queue welcome email: ' . $e->getMessage());
        }

        return $user;
    }
}
