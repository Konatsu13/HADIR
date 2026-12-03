<?php

namespace App\Http\Controllers\Hadir;

use App\Enums\SchoolRole;
use App\Enums\TeamRole;
use App\Http\Controllers\Controller;
use App\Models\Membership;
use App\Models\ParentStudent;
use App\Models\Team;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class ParentStudentController extends Controller
{
    public function index(Request $request, Team $currentTeam): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $parents = Membership::query()
            ->with(['user:id,name,email'])
            ->where('team_id', $currentTeam->id)
            ->where('school_role', SchoolRole::Parent->value)
            ->orderBy('id')
            ->get()
            ->map(function (Membership $membership) use ($currentTeam): array {
                $links = ParentStudent::query()
                    ->with(['student:id,student_number,name,school_class_id,is_active', 'student.schoolClass:id,name'])
                    ->where('team_id', $currentTeam->id)
                    ->where('parent_user_id', $membership->user_id)
                    ->orderByDesc('is_active')
                    ->orderBy('id')
                    ->get();

                return [
                    'id' => $membership->user_id,
                    'name' => $membership->user->name,
                    'email' => $membership->user->email,
                    'is_active' => (bool) $membership->is_active,
                    'links' => $links->map(fn (ParentStudent $link) => [
                        'id' => $link->id,
                        'student_id' => $link->student_id,
                        'relationship' => $link->relationship,
                        'is_primary' => $link->is_primary,
                        'is_active' => $link->is_active,
                        'student' => $link->student ? [
                            'id' => $link->student->id,
                            'student_number' => $link->student->student_number,
                            'name' => $link->student->name,
                            'class_name' => $link->student->schoolClass?->name,
                        ] : null,
                    ])->values(),
                ];
            })
            ->values();

        return response()->json(['data' => $parents]);
    }

    public function storeParent(Request $request, Team $currentTeam): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'max:100'],
            'student_ids' => ['sometimes', 'array', 'max:15'],
            'student_ids.*' => [
                'integer',
                'distinct',
                Rule::exists('students', 'id')->where('team_id', $currentTeam->id)->whereNull('deleted_at'),
            ],
            'relationship' => ['sometimes', 'string', 'in:ayah,ibu,wali'],
        ]);

        $parent = DB::transaction(function () use ($currentTeam, $validated): User {
            $user = User::query()->create([
                'name' => trim($validated['name']),
                'email' => mb_strtolower(trim($validated['email'])),
                'password' => $validated['password'],
                'current_team_id' => $currentTeam->id,
            ]);
            $user->forceFill([
                'email_verified_at' => now(),
                'must_change_password' => true,
            ])->save();

            $currentTeam->memberships()->create([
                'user_id' => $user->id,
                'role' => TeamRole::Member,
                'school_role' => SchoolRole::Parent,
                'is_active' => true,
            ]);

            foreach ($validated['student_ids'] ?? [] as $index => $studentId) {
                ParentStudent::query()->create([
                    'team_id' => $currentTeam->id,
                    'parent_user_id' => $user->id,
                    'student_id' => $studentId,
                    'relationship' => $validated['relationship'] ?? 'wali',
                    'is_primary' => $index === 0,
                    'is_active' => true,
                ]);
            }

            return $user;
        });

        return response()->json([
            'data' => [
                'id' => $parent->id,
                'name' => $parent->name,
                'email' => $parent->email,
            ],
            'message' => 'Akun Orang Tua/Wali berhasil dibuat.',
        ], 201);
    }

    public function linkStudent(Request $request, Team $currentTeam): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $validated = $request->validate([
            'parent_user_id' => [
                'required',
                'integer',
                Rule::exists('team_members', 'user_id')->where(
                    fn ($query) => $query
                        ->where('team_id', $currentTeam->id)
                        ->where('school_role', SchoolRole::Parent->value),
                ),
            ],
            'student_id' => [
                'required',
                'integer',
                Rule::exists('students', 'id')->where('team_id', $currentTeam->id)->whereNull('deleted_at'),
            ],
            'relationship' => ['sometimes', 'string', 'in:ayah,ibu,wali'],
            'is_primary' => ['sometimes', 'boolean'],
        ]);

        $link = ParentStudent::query()->updateOrCreate(
            [
                'team_id' => $currentTeam->id,
                'parent_user_id' => $validated['parent_user_id'],
                'student_id' => $validated['student_id'],
            ],
            [
                'relationship' => $validated['relationship'] ?? 'wali',
                'is_primary' => (bool) ($validated['is_primary'] ?? false),
                'is_active' => true,
            ],
        );

        return response()->json([
            'data' => $link->load('student:id,student_number,name'),
            'message' => 'Relasi Orang Tua/Wali dengan siswa berhasil disimpan.',
        ], 201);
    }

    public function updateLink(Request $request, Team $currentTeam, int $parentStudent): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $link = ParentStudent::query()
            ->where('team_id', $currentTeam->id)
            ->findOrFail($parentStudent);

        $validated = $request->validate([
            'relationship' => ['sometimes', 'string', 'in:ayah,ibu,wali'],
            'is_primary' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $link->update($validated);

        return response()->json([
            'data' => $link->fresh()->load('student:id,student_number,name'),
            'message' => 'Relasi Orang Tua/Wali diperbarui.',
        ]);
    }

    public function destroyLink(Request $request, Team $currentTeam, int $parentStudent): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $link = ParentStudent::query()
            ->where('team_id', $currentTeam->id)
            ->findOrFail($parentStudent);

        $link->delete();

        return response()->json(['message' => 'Relasi Orang Tua/Wali dihapus.']);
    }

    private function authorizeAdmin(?User $actor, Team $team): void
    {
        abort_unless($actor instanceof User && $actor->schoolRole($team) === SchoolRole::Admin, 403);
    }
}
