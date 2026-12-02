<?php

namespace App\Http\Responses;

use App\Http\Responses\Concerns\RedirectsToCurrentTeam;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Laravel\Fortify\Contracts\LoginResponse as LoginResponseContract;
use Laravel\Fortify\Fortify;
use Symfony\Component\HttpFoundation\Response;

class LoginResponse implements LoginResponseContract
{
    use RedirectsToCurrentTeam;

    /**
     * @param  Request  $request
     */
    public function toResponse($request): Response
    {
        $user = $request->user();

        if ($user instanceof User && $user->must_change_password) {
            $redirect = route('password.first-login.edit');

            return $request->wantsJson()
                ? new JsonResponse(['must_change_password' => true, 'redirect' => $redirect], 200)
                : redirect()->route('password.first-login.edit');
        }

        if ($user instanceof User && $user->student()->exists()) {
            $redirect = route('hadir.student.home');

            return $request->wantsJson()
                ? new JsonResponse(['redirect' => $redirect], 200)
                : redirect()->route('hadir.student.home');
        }

        return $request->wantsJson()
            ? new JsonResponse(['two_factor' => false], 200)
            : redirect()->intended($this->redirectPathForCurrentTeam($request, Fortify::redirects('login')));
    }
}
