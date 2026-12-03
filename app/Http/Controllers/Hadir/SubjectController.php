<?php

namespace App\Http\Controllers\Hadir;

use App\Enums\SchoolRole;
use App\Http\Controllers\Controller;
use App\Models\Subject;
use App\Models\Team;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class SubjectController extends Controller
{
    public function index(Request $request, Team $currentTeam): JsonResponse
    {
        $role = $request->user()?->schoolRole($currentTeam);
        abort_unless(in_array($role, [SchoolRole::Admin, SchoolRole::Teacher], true), 403);

        $search = trim((string) $request->query('search', ''));

        $subjects = Subject::query()
            ->where('team_id', $currentTeam->id)
            ->when($search !== '', function ($query) use ($search): void {
                $pattern = '%'.mb_strtolower($search).'%';
                $query->where(function ($inner) use ($pattern): void {
                    $inner->whereRaw('LOWER(code) LIKE ?', [$pattern])
                        ->orWhereRaw('LOWER(name) LIKE ?', [$pattern]);
                });
            })
            ->when($request->has('is_active') && $request->query('is_active') !== '', function ($query) use ($request): void {
                $query->where('is_active', $request->boolean('is_active'));
            })
            ->orderBy('code')
            ->orderBy('name')
            ->get();

        return response()->json(['data' => $subjects]);
    }

    public function store(Request $request, Team $currentTeam): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $request->merge([
            'code' => strtoupper(trim((string) $request->input('code', ''))),
        ]);

        $validated = $request->validate([
            'code' => [
                'required',
                'string',
                'max:30',
                Rule::unique('subjects', 'code')
                    ->where('team_id', $currentTeam->id)
                    ->whereNull('deleted_at'),
            ],
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $subject = Subject::query()->create([
            'team_id' => $currentTeam->id,
            'code' => $validated['code'],
            'name' => trim($validated['name']),
            'description' => isset($validated['description']) ? trim((string) $validated['description']) : null,
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        return response()->json([
            'data' => $subject,
            'message' => 'Mata pelajaran berhasil ditambahkan.',
        ], 201);
    }

    public function show(Request $request, Team $currentTeam, int $subject): JsonResponse
    {
        $role = $request->user()?->schoolRole($currentTeam);
        abort_unless(in_array($role, [SchoolRole::Admin, SchoolRole::Teacher], true), 403);

        $model = Subject::query()
            ->where('team_id', $currentTeam->id)
            ->findOrFail($subject);

        return response()->json(['data' => $model]);
    }

    public function update(Request $request, Team $currentTeam, int $subject): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $model = Subject::query()
            ->where('team_id', $currentTeam->id)
            ->findOrFail($subject);

        if ($request->has('code')) {
            $request->merge([
                'code' => strtoupper(trim((string) $request->input('code', ''))),
            ]);
        }

        $validated = $request->validate([
            'code' => [
                'sometimes',
                'required',
                'string',
                'max:30',
                Rule::unique('subjects', 'code')
                    ->where('team_id', $currentTeam->id)
                    ->whereNull('deleted_at')
                    ->ignore($model->id),
            ],
            'name' => ['sometimes', 'required', 'string', 'max:120'],
            'description' => ['sometimes', 'nullable', 'string', 'max:500'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $model->update($validated);

        return response()->json([
            'data' => $model->fresh(),
            'message' => 'Mata pelajaran berhasil diperbarui.',
        ]);
    }

    public function destroy(Request $request, Team $currentTeam, int $subject): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $model = Subject::query()
            ->where('team_id', $currentTeam->id)
            ->findOrFail($subject);

        $hasActiveSchedules = $model->schedules()->where('is_active', true)->exists();
        if ($hasActiveSchedules) {
            return response()->json([
                'message' => 'Mata pelajaran masih dipakai pada jadwal aktif. Nonaktifkan jadwal terkait terlebih dahulu.',
            ], 409);
        }

        $model->delete();

        return response()->json(['message' => 'Mata pelajaran diarsipkan.']);
    }

    private function authorizeAdmin(?User $actor, Team $team): void
    {
        abort_unless($actor instanceof User && $actor->schoolRole($team) === SchoolRole::Admin, 403);
    }
}
