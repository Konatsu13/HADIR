<?php

namespace App\Http\Responses;

use App\Enums\SchoolRole;
use App\Http\Responses\Concerns\RedirectsToCurrentTeam;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\URL;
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

        if (! $user instanceof User) {
            abort(403);
        }

        if ($user->must_change_password) {
            $redirect = route('password.first-login.edit');

            return $request->wantsJson()
                ? new JsonResponse(['must_change_password' => true, 'redirect' => $redirect], 200)
                : redirect()->route('password.first-login.edit');
        }

        $role = $user->resolveSchoolRole();

        if ($role === SchoolRole::Student) {
            $redirect = route('hadir.student.home');

            return $request->wantsJson()
                ? new JsonResponse(['redirect' => $redirect], 200)
                : redirect()->route('hadir.student.home');
        }

        if ($role === SchoolRole::Parent) {
            $redirect = route('hadir.parent.home');

            return $request->wantsJson()
                ? new JsonResponse(['redirect' => $redirect], 200)
                : redirect()->route('hadir.parent.home');
        }

        if (in_array($role, [SchoolRole::Admin, SchoolRole::Teacher], true)) {
            $team = $this->currentTeam($request);
            URL::defaults(['current_team' => $team->slug]);
            $redirect = route('hadir.workspace', ['current_team' => $team->slug]);

            return $request->wantsJson()
                ? new JsonResponse(['redirect' => $redirect], 200)
                : redirect()->intended($redirect);
        }

        return $request->wantsJson()
            ? new JsonResponse(['two_factor' => false], 200)
            : redirect()->intended($this->redirectPathForCurrentTeam($request, Fortify::redirects('login')));
    }
}
