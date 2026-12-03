<?php

namespace App\Http\Responses;

use Illuminate\Http\JsonResponse;
use Laravel\Fortify\Contracts\RegisterResponse as RegisterResponseContract;
use Laravel\Fortify\Fortify;

class RegisterResponse implements RegisterResponseContract
{
    public function toResponse($request)
    {
        $user = $request->user();

        if ($user) {
            $intended = (string) $request->session()->get('url.intended', '');
            $intendedPath = $intended !== '' ? '/' . ltrim((string) parse_url($intended, PHP_URL_PATH), '/') : '';

            if ($intendedPath !== '') {
                if ((str_starts_with($intendedPath, '/admin') && !$user->canAccessAdmin())
                    || (str_starts_with($intendedPath, '/retailer') && !$user->isRetailer())) {
                    $request->session()->forget('url.intended');
                }
            }
        }

        return $request->wantsJson()
            ? new JsonResponse('', 201)
            : redirect()->intended(Fortify::redirects('register'));
    }
}

