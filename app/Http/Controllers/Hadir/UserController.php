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

        $search = trim((string) $request->query('search', ''));
        $role = trim((string) $request->query('school_role', ''));

        return response()->json(Membership::query()
            ->with('user:id,name,email')
            ->where('team_id', $currentTeam->id)
            ->whereNotNull('school_role')
            ->when($role !== '', fn ($query) => $query->where('school_role', $role))
            ->when($search !== '', function ($query) use ($search): void {
                $pattern = '%'.mb_strtolower($search).'%';
                $query->whereHas('user', function ($users) use ($pattern): void {
                    $users->whereRaw('LOWER(name) LIKE ?', [$pattern])
                        ->orWhereRaw('LOWER(email) LIKE ?', [$pattern]);
                });
            })
            ->orderBy('id')
            ->paginate($request->integer('per_page', 50)));
    }

    public function store(Request $request, Team $currentTeam): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'school_role' => ['required', Rule::enum(SchoolRole::class)],
            'password' => ['nullable', 'string', 'min:8', 'max:100'],
        ]);

        $hasExplicitPassword = filled($validated['password'] ?? null);

        $user = DB::transaction(function () use ($validated, $currentTeam, $hasExplicitPassword): User {
            $user = User::query()->create([
                'name' => trim($validated['name']),
                'email' => mb_strtolower(trim($validated['email'])),
                'password' => $hasExplicitPassword ? $validated['password'] : Str::random(64),
                'current_team_id' => $currentTeam->id,
            ]);

            if ($hasExplicitPassword) {
                $user->forceFill([
                    'email_verified_at' => now(),
                    'must_change_password' => true,
                ])->save();
            }

            $currentTeam->memberships()->create([
                'user_id' => $user->id,
                'role' => TeamRole::Member,
                'school_role' => $validated['school_role'],
                'is_active' => true,
            ]);

            return $user;
        });

        if ($hasExplicitPassword) {
            return response()->json([
                'data' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'school_role' => $validated['school_role'],
                    'is_active' => true,
                ],
                'message' => 'Akun dibuat dengan kata sandi sementara (wajib diganti saat login pertama).',
            ], 201);
        }

        $resetStatus = Password::sendResetLink(['email' => $user->email]);
        $user->sendEmailVerificationNotification();

        return response()->json([
            'data' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'school_role' => $validated['school_role'],
                'is_active' => true,
            ],
            'message' => $resetStatus === Password::RESET_LINK_SENT
                ? 'Akun dibuat. Tautan pengaturan kata sandi dan verifikasi dikirim melalui email.'
                : 'Akun dibuat. Pengiriman email aktivasi perlu diperiksa.',
        ], 201);
    }

    public function update(Request $request, Team $currentTeam, int $user): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'school_role' => ['sometimes', 'required', Rule::enum(SchoolRole::class)],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if ($request->user()->id === $user && (array_key_exists('school_role', $validated) || ($validated['is_active'] ?? true) === false)) {
            abort(409, 'Peran atau status aktif akun sendiri tidak dapat diubah di sini.');
        }

        $membership = $this->findMembership($currentTeam, $user);

        DB::transaction(function () use ($membership, $validated, $currentTeam): void {
            Team::query()->whereKey($currentTeam->id)->lockForUpdate()->firstOrFail();
            $membership = Membership::query()->with('user')->lockForUpdate()->findOrFail($membership->id);

            $nextRole = $validated['school_role'] ?? $membership->school_role->value;
            $nextActive = array_key_exists('is_active', $validated) ? (bool) $validated['is_active'] : (bool) $membership->is_active;

            $removingAdminPower = $membership->school_role === SchoolRole::Admin
                && ($nextRole !== SchoolRole::Admin->value || ! $nextActive);

            if (
                $removingAdminPower
                && $currentTeam->memberships()
                    ->where('school_role', SchoolRole::Admin->value)
                    ->where('is_active', true)
                    ->count() <= 1
            ) {
                abort(409, 'Sekolah harus memiliki setidaknya satu admin.');
            }

            if (isset($validated['name'])) {
                $membership->user->update(['name' => trim($validated['name'])]);
            }

            $membership->update([
                'school_role' => $nextRole,
                'is_active' => $nextActive,
            ]);
        });

        $membership->refresh();

        return response()->json([
            'data' => [
                'user_id' => $user,
                'name' => $membership->user->name,
                'school_role' => $membership->school_role->value,
                'is_active' => (bool) $membership->is_active,
            ],
            'message' => 'Data akun berhasil diperbarui.',
        ]);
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
