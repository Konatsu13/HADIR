<?php

namespace App\Http\Controllers\Hadir;

use App\Enums\SchoolRole;
use App\Http\Controllers\Controller;
use App\Models\Student;
use App\Models\Team;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class StudentController extends Controller
{
    public function index(Request $request, Team $currentTeam): JsonResponse
    {
        Gate::authorize('viewAny', [Student::class, $currentTeam]);

        $search = trim((string) $request->query('search', ''));

        $students = Student::query()
            ->with('schoolClass:id,name,grade')
            ->where('team_id', $currentTeam->id)
            ->when($request->user()->schoolRole($currentTeam) === SchoolRole::Teacher,
                fn (Builder $query) => $query->whereHas(
                    'schoolClass.teachers',
                    fn (Builder $teachers) => $teachers->whereKey($request->user()->id),
                ))
            ->when($search !== '', function (Builder $query) use ($search): void {
                $pattern = '%'.mb_strtolower($search).'%';
                $query->where(function (Builder $inner) use ($pattern): void {
                    $inner->whereRaw('LOWER(name) LIKE ?', [$pattern])
                        ->orWhereRaw('LOWER(student_number) LIKE ?', [$pattern]);
                });
            })
            ->when($request->filled('school_class_id'), fn (Builder $query) => $query->where('school_class_id', $request->integer('school_class_id')))
            ->when($request->has('is_active') && $request->query('is_active') !== '', function (Builder $query) use ($request): void {
                $query->where('is_active', $request->boolean('is_active'));
            })
            ->orderBy('name')
            ->paginate($request->integer('per_page', 100));

        return response()->json($students);
    }

    public function store(Request $request, Team $currentTeam): JsonResponse
    {
        Gate::authorize('create', [Student::class, $currentTeam]);
        $validated = $request->validate($this->rules($request, $currentTeam));

        $student = Student::query()->create([
            ...$validated,
            'team_id' => $currentTeam->id,
        ]);

        return response()->json(['data' => $student->load('schoolClass:id,name,grade')], 201);
    }

    public function show(Request $request, Team $currentTeam, int $student): JsonResponse
    {
        $model = $this->findForTeam($currentTeam, $student);
        Gate::authorize('view', $model);

        return response()->json(['data' => $model->load('schoolClass:id,name,grade')]);
    }

    public function update(Request $request, Team $currentTeam, int $student): JsonResponse
    {
        $model = $this->findForTeam($currentTeam, $student);
        Gate::authorize('update', $model);
        $model->update($request->validate($this->rules($request, $currentTeam, $model)));

        return response()->json(['data' => $model->fresh()->load('schoolClass:id,name,grade')]);
    }

    public function destroy(Request $request, Team $currentTeam, int $student): JsonResponse
    {
        $model = $this->findForTeam($currentTeam, $student);
        Gate::authorize('delete', $model);
        $model->delete();

        return response()->json(['message' => 'Data siswa diarsipkan.']);
    }

    /** @return array<string, mixed> */
    private function rules(Request $request, Team $team, ?Student $student = null): array
    {
        return [
            'student_number' => [
                $student === null ? 'required' : 'sometimes',
                'string',
                'max:50',
                Rule::unique('students', 'student_number')->where('team_id', $team->id)->ignore($student?->id),
            ],
            'name' => [$student === null ? 'required' : 'sometimes', 'string', 'max:150'],
            'gender' => ['nullable', 'string', 'in:L,P'],
            'school_class_id' => [
                'nullable',
                'integer',
                Rule::exists('school_classes', 'id')->where('team_id', $team->id),
            ],
            'user_id' => [
                'nullable',
                'integer',
                Rule::exists('team_members', 'user_id')->where(
                    fn ($query) => $query
                        ->where('team_id', $team->id)
                        ->where('school_role', SchoolRole::Student->value),
                ),
                Rule::unique('students', 'user_id')->where('team_id', $team->id)->ignore($student?->id),
            ],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    private function findForTeam(Team $team, int $studentId): Student
    {
        return Student::query()->where('team_id', $team->id)->findOrFail($studentId);
    }
}
