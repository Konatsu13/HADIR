<?php

namespace App\Http\Controllers\Auth;

use App\Enums\SchoolRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateInitialPasswordRequest;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class InitialPasswordController extends Controller
{
    public function edit(Request $request): Response
    {
        abort_unless($request->user() instanceof User && $request->user()->must_change_password, 404);

        return Inertia::render('auth/initial-password');
    }

    public function update(UpdateInitialPasswordRequest $request): RedirectResponse
    {
        $user = $request->user();

        abort_unless($user instanceof User, 403);

        $user->forceFill([
            'password' => $request->validated('password'),
            'must_change_password' => false,
        ])->save();

        $role = $user->resolveSchoolRole();

        if ($role === SchoolRole::Student) {
            return redirect()->route('hadir.student.home')->with('status', 'Sandi berhasil diperbarui.');
        }

        if ($role === SchoolRole::Parent) {
            return redirect()->route('hadir.parent.home')->with('status', 'Sandi berhasil diperbarui.');
        }

        $team = $user->resolveSchoolTeam();

        if (in_array($role, [SchoolRole::Admin, SchoolRole::Teacher], true) && $team !== null) {
            return redirect()->route('hadir.workspace', ['current_team' => $team->slug])
                ->with('status', 'Sandi berhasil diperbarui.');
        }

        if ($team !== null) {
            return redirect()->route('dashboard', ['current_team' => $team->slug])
                ->with('status', 'Sandi berhasil diperbarui.');
        }

        return redirect()->route('home')->with('status', 'Sandi berhasil diperbarui.');
    }
}
