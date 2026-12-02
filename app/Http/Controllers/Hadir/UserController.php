<?php

namespace App\Http\Controllers\Hadir;

use App\Enums\SchoolRole;
use App\Enums\TeamRole;
use App\Http\Controllers\Controller;
use App\Models\Membership;
use App\Models\Team;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class UserController extends Controller
{
    public function index(Request $request, Team $currentTeam): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);

        return response()->json(Membership::query()
            ->with('user:id,name,email')
            ->where('team_id', $currentTeam->id)
            ->whereNotNull('school_role')
            ->orderBy('id')
            ->paginate(25));
    }

    public function store(Request $request, Team $currentTeam): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'school_role' => ['required', Rule::enum(SchoolRole::class)],
        ]);

        $user = DB::transaction(function () use ($validated, $currentTeam): User {
            $user = User::query()->create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => Str::random(64),
            ]);

            $currentTeam->memberships()->create([
                'user_id' => $user->id,
                'role' => TeamRole::Member,
                'school_role' => $validated['school_role'],
            ]);

            return $user;
        });

        $resetStatus = Password::sendResetLink(['email' => $user->email]);
        $user->sendEmailVerificationNotification();

        return response()->json([
            'data' => ['id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'school_role' => $validated['school_role']],
            'message' => $resetStatus === Password::RESET_LINK_SENT
                ? 'Akun dibuat. Tautan pengaturan kata sandi dan verifikasi dikirim melalui email.'
                : 'Akun dibuat. Pengiriman email aktivasi perlu diperiksa.',
        ], 201);
    }

    public function update(Request $request, Team $currentTeam, int $user): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);
        abort_if($request->user()->id === $user, 409, 'Peran akun sendiri tidak dapat diubah di sini.');

        $validated = $request->validate([
            'school_role' => ['required', Rule::enum(SchoolRole::class)],
        ]);
        $membership = $this->findMembership($currentTeam, $user);

        DB::transaction(function () use ($membership, $validated, $currentTeam): void {
            Team::query()->whereKey($currentTeam->id)->lockForUpdate()->firstOrFail();
            $membership = Membership::query()->lockForUpdate()->findOrFail($membership->id);

            if (
                $membership->school_role === SchoolRole::Admin
                && $validated['school_role'] !== SchoolRole::Admin->value
                && $currentTeam->memberships()->where('school_role', SchoolRole::Admin->value)->count() <= 1
            ) {
                abort(409, 'Sekolah harus memiliki setidaknya satu admin.');
            }

            $membership->update(['school_role' => $validated['school_role']]);
        });

        return response()->json(['data' => ['user_id' => $user, 'school_role' => $validated['school_role']]]);
    }

    public function destroy(Request $request, Team $currentTeam, int $user): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);
        abort_if($request->user()->id === $user, 409, 'Akun sendiri tidak dapat dikeluarkan dari sekolah.');
        $membership = $this->findMembership($currentTeam, $user);

        DB::transaction(function () use ($membership, $currentTeam): void {
            Team::query()->whereKey($currentTeam->id)->lockForUpdate()->firstOrFail();
            $membership = Membership::query()->lockForUpdate()->findOrFail($membership->id);
            abort_if($membership->role === TeamRole::Owner, 409, 'Pemilik sekolah tidak dapat dikeluarkan.');

            if (
                $membership->school_role === SchoolRole::Admin
                && $currentTeam->memberships()->where('school_role', SchoolRole::Admin->value)->count() <= 1
            ) {
                abort(409, 'Sekolah harus memiliki setidaknya satu admin.');
            }

            $membership->delete();
        });

        return response()->json(['message' => 'Akun dikeluarkan dari sekolah.']);
    }

    private function authorizeAdmin(User $actor, Team $team): void
    {
        abort_unless($actor->schoolRole($team) === SchoolRole::Admin, 403);
    }

    private function findMembership(Team $team, int $userId): Membership
    {
        return Membership::query()
            ->where('team_id', $team->id)
            ->where('user_id', $userId)
            ->whereNotNull('school_role')
            ->firstOrFail();
    }
}
