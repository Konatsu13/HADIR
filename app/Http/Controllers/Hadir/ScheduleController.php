<?php

namespace App\Http\Controllers\Hadir;

use App\Enums\SchoolRole;
use App\Http\Controllers\Controller;
use App\Models\Schedule;
use App\Models\Semester;
use App\Models\Team;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ScheduleController extends Controller
{
    public function index(Request $request, Team $currentTeam): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $role = $user->resolveSchoolRole($currentTeam);
        abort_if($role === null, 403);

        $query = Schedule::query()
            ->where('team_id', $currentTeam->id)
            ->with([
                'academicYear:id,name,is_active',
                'semester:id,name,number,is_active',
                'schoolClass:id,name,grade',
                'subject:id,code,name',
                'teacher:id,name,email',
            ])
            ->when($request->filled('academic_year_id'), fn (Builder $q) => $q->where('academic_year_id', $request->integer('academic_year_id')))
            ->when($request->filled('semester_id'), fn (Builder $q) => $q->where('semester_id', $request->integer('semester_id')))
            ->when($request->filled('school_class_id'), fn (Builder $q) => $q->where('school_class_id', $request->integer('school_class_id')))
            ->when($request->filled('day_of_week'), fn (Builder $q) => $q->where('day_of_week', $request->integer('day_of_week')))
            ->orderBy('day_of_week')
            ->orderBy('start_time');

        if ($role === SchoolRole::Teacher) {
            $query->where('teacher_id', $user->id);
        } elseif ($role === SchoolRole::Student) {
            $student = $user->student()->where('team_id', $currentTeam->id)->where('is_active', true)->first();
            if ($student === null || $student->school_class_id === null) {
                return response()->json(['data' => []]);
            }
            $query->where('school_class_id', $student->school_class_id)->where('is_active', true);
        } elseif ($role === SchoolRole::Parent) {
            $childClassIds = $user->children()
                ->wherePivot('team_id', $currentTeam->id)
                ->wherePivot('is_active', true)
                ->where('students.is_active', true)
                ->pluck('students.school_class_id')
                ->filter()
                ->unique()
                ->values();

            if ($childClassIds->isEmpty()) {
                return response()->json(['data' => []]);
            }

            $query->whereIn('school_class_id', $childClassIds)->where('is_active', true);
        }

        return response()->json(['data' => $query->get()]);
    }

    public function store(Request $request, Team $currentTeam): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $validated = $this->validateSchedule($request, $currentTeam);

        $schedule = DB::transaction(function () use ($currentTeam, $validated): Schedule {
            Team::query()->whereKey($currentTeam->id)->lockForUpdate()->firstOrFail();

            $this->ensureValidPeriodAndNoConflicts($currentTeam, $validated);

            return Schedule::query()->create([
                ...$validated,
                'team_id' => $currentTeam->id,
                'is_active' => (bool) ($validated['is_active'] ?? true),
            ]);
        });

        return response()->json([
            'data' => $schedule->load([
                'academicYear:id,name,is_active',
                'semester:id,name,number,is_active',
                'schoolClass:id,name,grade',
                'subject:id,code,name',
                'teacher:id,name,email',
            ]),
            'message' => 'Jadwal pelajaran berhasil ditambahkan.',
        ], 201);
    }

    public function update(Request $request, Team $currentTeam, int $schedule): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $model = Schedule::query()
            ->where('team_id', $currentTeam->id)
            ->findOrFail($schedule);

        $validated = $this->validateSchedule($request, $currentTeam, $model);

        $merged = [
            'academic_year_id' => $validated['academic_year_id'] ?? $model->academic_year_id,
            'semester_id' => $validated['semester_id'] ?? $model->semester_id,
            'school_class_id' => $validated['school_class_id'] ?? $model->school_class_id,
            'subject_id' => $validated['subject_id'] ?? $model->subject_id,
            'teacher_id' => $validated['teacher_id'] ?? $model->teacher_id,
            'day_of_week' => $validated['day_of_week'] ?? $model->day_of_week,
            'start_time' => $validated['start_time'] ?? $model->start_time,
            'end_time' => $validated['end_time'] ?? $model->end_time,
            'room' => array_key_exists('room', $validated) ? $validated['room'] : $model->room,
            'is_active' => array_key_exists('is_active', $validated) ? (bool) $validated['is_active'] : $model->is_active,
        ];

        $updated = DB::transaction(function () use ($currentTeam, $model, $merged): Schedule {
            Team::query()->whereKey($currentTeam->id)->lockForUpdate()->firstOrFail();

            $this->ensureValidPeriodAndNoConflicts($currentTeam, $merged, $model->id);
            $model->update($merged);

            return $model->fresh()->load([
                'academicYear:id,name,is_active',
                'semester:id,name,number,is_active',
                'schoolClass:id,name,grade',
                'subject:id,code,name',
                'teacher:id,name,email',
            ]);
        });

        return response()->json([
            'data' => $updated,
            'message' => 'Jadwal pelajaran berhasil diperbarui.',
        ]);
    }

    public function destroy(Request $request, Team $currentTeam, int $schedule): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $model = Schedule::query()
            ->where('team_id', $currentTeam->id)
            ->findOrFail($schedule);

        $model->delete();

        return response()->json(['message' => 'Jadwal pelajaran dihapus.']);
    }

    /**
     * @return array<string, mixed>
     */
    private function validateSchedule(Request $request, Team $team, ?Schedule $existing = null): array
    {
        $req = $existing === null ? 'required' : 'sometimes';

        return $request->validate([
            'academic_year_id' => [
                $req,
                'integer',
                Rule::exists('academic_years', 'id')->where('team_id', $team->id)->whereNull('deleted_at'),
            ],
            'semester_id' => [
                $req,
                'integer',
                Rule::exists('semesters', 'id')->where('team_id', $team->id)->whereNull('deleted_at'),
            ],
            'school_class_id' => [
                $req,
                'integer',
                Rule::exists('school_classes', 'id')->where('team_id', $team->id)->whereNull('deleted_at'),
            ],
            'subject_id' => [
                $req,
                'integer',
                Rule::exists('subjects', 'id')->where('team_id', $team->id)->whereNull('deleted_at'),
            ],
            'teacher_id' => [
                $req,
                'integer',
                Rule::exists('team_members', 'user_id')->where(
                    fn ($query) => $query
                        ->where('team_id', $team->id)
                        ->whereIn('school_role', [SchoolRole::Teacher->value, SchoolRole::Admin->value])
                        ->where('is_active', true),
                ),
            ],
            'day_of_week' => [$req, 'integer', 'min:1', 'max:7'],
            'start_time' => [$req, 'date_format:H:i'],
            'end_time' => [$req, 'date_format:H:i'],
            'room' => ['nullable', 'string', 'max:60'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function ensureValidPeriodAndNoConflicts(Team $team, array $data, ?int $ignoreScheduleId = null): void
    {
        if ($data['start_time'] >= $data['end_time']) {
            throw ValidationException::withMessages([
                'end_time' => 'Waktu selesai harus lebih akhir daripada waktu mulai.',
            ]);
        }

        $semester = Semester::query()
            ->where('team_id', $team->id)
            ->where('academic_year_id', $data['academic_year_id'])
            ->find($data['semester_id']);

        if ($semester === null) {
            throw ValidationException::withMessages([
                'semester_id' => 'Semester harus sesuai dengan tahun ajaran yang dipilih.',
            ]);
        }

        if (! ($data['is_active'] ?? true)) {
            return;
        }

        $baseConflictQuery = fn () => Schedule::query()
            ->where('team_id', $team->id)
            ->where('academic_year_id', $data['academic_year_id'])
            ->where('semester_id', $data['semester_id'])
            ->where('day_of_week', $data['day_of_week'])
            ->where('is_active', true)
            ->when($ignoreScheduleId !== null, fn (Builder $q) => $q->whereKeyNot($ignoreScheduleId))
            ->where('start_time', '<', $data['end_time'])
            ->where('end_time', '>', $data['start_time']);

        if ($baseConflictQuery()->where('school_class_id', $data['school_class_id'])->exists()) {
            throw ValidationException::withMessages([
                'school_class_id' => 'Jadwal kelas bertabrakan dengan jadwal lain pada hari dan jam tersebut.',
            ]);
        }

        if ($baseConflictQuery()->where('teacher_id', $data['teacher_id'])->exists()) {
            throw ValidationException::withMessages([
                'teacher_id' => 'Jadwal guru bertabrakan dengan jadwal mengajar lain pada hari dan jam tersebut.',
            ]);
        }
    }

    private function authorizeAdmin(?User $actor, Team $team): void
    {
        abort_unless($actor instanceof User && $actor->schoolRole($team) === SchoolRole::Admin, 403);
    }
}
