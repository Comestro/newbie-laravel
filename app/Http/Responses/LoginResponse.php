<?php

namespace App\Http\Responses;

use Laravel\Fortify\Contracts\LoginResponse as LoginResponseContract;

class LoginResponse implements LoginResponseContract
{
    /**
     * Create an HTTP response that represents the object.
     *
     * @param  \Illuminate\Http\Request  $request
     * @return \Symfony\Component\HttpFoundation\Response
     */
    public function toResponse($request)
    {
        $user = $request->user();

        $intended = (string) $request->session()->get('url.intended', '');
        $intendedPath = $intended !== '' ? '/' . ltrim((string) parse_url($intended, PHP_URL_PATH), '/') : '';

        if ($intendedPath !== '') {
            if ((str_starts_with($intendedPath, '/admin') && !$user->canAccessAdmin())
                || (str_starts_with($intendedPath, '/retailer') && !$user->isRetailer())) {
                $request->session()->forget('url.intended');
            }
        }

        $redirectRoute = match (true) {
            $user->canAccessAdmin() => $user->firstAdminRoute(),
            $user->isRetailer() => route('retailer.dashboard'),
            default => route('home'),
        };

        return $request->wantsJson()
            ? response()->json(['two_factor' => false])
            : redirect()->intended($redirectRoute);
    }
}

