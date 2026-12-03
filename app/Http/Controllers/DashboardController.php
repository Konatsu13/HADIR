<?php

namespace App\Http\Controllers;

use App\Enums\SchoolRole;
use App\Models\TeamInvitation;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request): Response|RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $role = $user->resolveSchoolRole();

        if ($role === SchoolRole::Student) {
            return redirect()->route('hadir.student.home');
        }

        if ($role === SchoolRole::Parent) {
            return redirect()->route('hadir.parent.home');
        }

        if (in_array($role, [SchoolRole::Admin, SchoolRole::Teacher], true)) {
            $team = $user->resolveSchoolTeam();

            if ($team !== null && $user->schoolRole($team) === $role) {
                return redirect()->route('hadir.workspace', [
                    'current_team' => $team->slug,
                ]);
            }
        }

        $email = strtolower($user->email);
        $pendingInvitations = TeamInvitation::query()
            ->with(['inviter', 'team'])
            ->whereRaw('LOWER(email) = ?', [$email])
            ->whereNull('accepted_at')
            ->where(fn ($query) => $query
                ->whereNull('expires_at')
                ->orWhere('expires_at', '>=', now()))
            ->latest()
            ->get()
            ->map(fn (TeamInvitation $invitation) => [
                'code' => $invitation->code,
                'inviterName' => $invitation->inviter->name,
                'team' => [
                    'name' => $invitation->team->name,
                    'slug' => $invitation->team->slug,
                ],
            ]);

        return Inertia::render('dashboard', [
            'pendingInvitations' => $pendingInvitations,
        ]);
    }
}
