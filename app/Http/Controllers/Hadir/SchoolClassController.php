<?php

namespace App\Http\Controllers\Hadir;

use App\Enums\SchoolRole;
use App\Http\Controllers\Controller;
use App\Models\SchoolClass;
use App\Models\Team;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Exists;

class SchoolClassController extends Controller
{
    public function index(Request $request, Team $currentTeam): JsonResponse
    {
        Gate::authorize('viewAny', [SchoolClass::class, $currentTeam]);

        $search = trim((string) $request->query('search', ''));

        $classes = SchoolClass::query()
            ->with(['homeroomTeacher:id,name', 'teachers:id,name'])
            ->withCount('students')
            ->where('team_id', $currentTeam->id)
            ->when($request->user()->schoolRole($currentTeam) === SchoolRole::Teacher,
                fn (Builder $query) => $query->whereHas(
                    'teachers',
                    fn (Builder $teachers) => $teachers->whereKey($request->user()->id),
                ))
            ->when($search !== '', function (Builder $query) use ($search): void {
                $pattern = '%'.mb_strtolower($search).'%';
                $query->where(function (Builder $inner) use ($pattern): void {
                    $inner->whereRaw('LOWER(name) LIKE ?', [$pattern])
                        ->orWhereRaw('LOWER(grade) LIKE ?', [$pattern]);
                });
            })
            ->when($request->has('is_active') && $request->query('is_active') !== '', function (Builder $query) use ($request): void {
                $query->where('is_active', $request->boolean('is_active'));
            })
            ->orderBy('grade')
            ->orderBy('name')
            ->paginate($request->integer('per_page', 50));

        return response()->json($classes);
    }

    public function store(Request $request, Team $currentTeam): JsonResponse
    {
        Gate::authorize('create', [SchoolClass::class, $currentTeam]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:80', Rule::unique('school_classes', 'name')->where('team_id', $currentTeam->id)],
            'grade' => ['required', 'string', 'max:40'],
            'schedule' => ['nullable', 'string', 'max:120'],
            'homeroom_teacher_id' => ['nullable', 'integer', $this->teacherExists($currentTeam)],
            'teacher_ids' => ['sometimes', 'array', 'max:20'],
            'teacher_ids.*' => ['integer', 'distinct', $this->teacherExists($currentTeam)],
        ]);

        $teacherIds = $validated['teacher_ids'] ?? [];
        unset($validated['teacher_ids']);
        $schoolClass = SchoolClass::query()->create([
            ...$validated,
            'team_id' => $currentTeam->id,
        ]);
        if ($schoolClass->homeroom_teacher_id !== null) {
            $teacherIds[] = $schoolClass->homeroom_teacher_id;
        }
        $schoolClass->teachers()->sync(array_unique($teacherIds));

        return response()->json(['data' => $schoolClass->load('teachers:id,name')], 201);
    }

    public function show(Request $request, Team $currentTeam, int $schoolClass): JsonResponse
    {
        $model = $this->findForTeam($currentTeam, $schoolClass);
        Gate::authorize('view', $model);

        return response()->json(['data' => $model->load(['homeroomTeacher:id,name', 'teachers:id,name'])->loadCount('students')]);
    }

    public function update(Request $request, Team $currentTeam, int $schoolClass): JsonResponse
    {
        $model = $this->findForTeam($currentTeam, $schoolClass);
        Gate::authorize('update', $model);

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:80', Rule::unique('school_classes', 'name')->where('team_id', $currentTeam->id)->ignore($model->id)],
            'grade' => ['sometimes', 'required', 'string', 'max:40'],
            'schedule' => ['sometimes', 'nullable', 'string', 'max:120'],
            'homeroom_teacher_id' => ['sometimes', 'nullable', 'integer', $this->teacherExists($currentTeam)],
            'teacher_ids' => ['sometimes', 'array', 'max:20'],
            'teacher_ids.*' => ['integer', 'distinct', $this->teacherExists($currentTeam)],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $teacherIds = $validated['teacher_ids'] ?? null;
        unset($validated['teacher_ids']);
        $model->update($validated);

        if ($teacherIds !== null || array_key_exists('homeroom_teacher_id', $validated)) {
            $teacherIds ??= $model->teachers()->pluck('users.id')->all();
            if ($model->homeroom_teacher_id !== null) {
                $teacherIds[] = $model->homeroom_teacher_id;
            }
            $model->teachers()->sync(array_unique($teacherIds));
        }

        return response()->json(['data' => $model->fresh()->load('teachers:id,name')]);
    }

    public function destroy(Request $request, Team $currentTeam, int $schoolClass): JsonResponse
    {
        $model = $this->findForTeam($currentTeam, $schoolClass);
        Gate::authorize('delete', $model);
        $model->delete();

        return response()->json(['message' => 'Kelas diarsipkan.']);
    }

    private function findForTeam(Team $team, int $schoolClassId): SchoolClass
    {
        return SchoolClass::query()->where('team_id', $team->id)->findOrFail($schoolClassId);
    }

    private function teacherExists(Team $team): Exists
    {
        return Rule::exists('team_members', 'user_id')->where(
            fn ($query) => $query
                ->where('team_id', $team->id)
                ->where('school_role', SchoolRole::Teacher->value),
        );
    }
}
