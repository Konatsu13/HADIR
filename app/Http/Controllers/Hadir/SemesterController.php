<?php

namespace App\Http\Controllers\Hadir;

use App\Enums\SchoolRole;
use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\Semester;
use App\Models\Team;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class SemesterController extends Controller
{
    public function index(Request $request, Team $currentTeam): JsonResponse
    {
        $role = $request->user()?->schoolRole($currentTeam);
        abort_unless(in_array($role, [SchoolRole::Admin, SchoolRole::Teacher], true), 403);

        $semesters = Semester::query()
            ->where('team_id', $currentTeam->id)
            ->with('academicYear:id,name,is_active')
            ->when($request->filled('academic_year_id'), fn ($query) => $query->where('academic_year_id', $request->integer('academic_year_id')))
            ->orderByDesc('is_active')
            ->orderBy('number')
            ->get();

        return response()->json(['data' => $semesters]);
    }

    public function store(Request $request, Team $currentTeam): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $validated = $request->validate([
            'academic_year_id' => [
                'required',
                'integer',
                Rule::exists('academic_years', 'id')->where('team_id', $currentTeam->id)->whereNull('deleted_at'),
            ],
            'name' => ['required', 'string', 'max:60'],
            'number' => ['required', 'integer', 'min:1', 'max:4'],
            'starts_on' => ['required', 'date'],
            'ends_on' => ['required', 'date', 'after:starts_on'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $semester = DB::transaction(function () use ($currentTeam, $validated): Semester {
            Team::query()->whereKey($currentTeam->id)->lockForUpdate()->firstOrFail();

            $activate = (bool) ($validated['is_active'] ?? false);
            if ($activate) {
                Semester::query()
                    ->where('team_id', $currentTeam->id)
                    ->update(['is_active' => false]);

                AcademicYear::query()
                    ->where('team_id', $currentTeam->id)
                    ->whereKeyNot($validated['academic_year_id'])
                    ->update(['is_active' => false]);
                AcademicYear::query()
                    ->where('team_id', $currentTeam->id)
                    ->whereKey($validated['academic_year_id'])
                    ->update(['is_active' => true]);
            }

            return Semester::query()->create([
                'team_id' => $currentTeam->id,
                'academic_year_id' => $validated['academic_year_id'],
                'name' => trim($validated['name']),
                'number' => (int) $validated['number'],
                'starts_on' => $validated['starts_on'],
                'ends_on' => $validated['ends_on'],
                'is_active' => $activate,
            ]);
        });

        return response()->json([
            'data' => $semester->load('academicYear:id,name,is_active'),
            'message' => 'Semester berhasil ditambahkan.',
        ], 201);
    }

    public function update(Request $request, Team $currentTeam, int $semester): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $model = Semester::query()
            ->where('team_id', $currentTeam->id)
            ->findOrFail($semester);

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:60'],
            'number' => ['sometimes', 'required', 'integer', 'min:1', 'max:4'],
            'starts_on' => ['sometimes', 'required', 'date'],
            'ends_on' => ['sometimes', 'required', 'date'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $startsOn = $validated['starts_on'] ?? $model->starts_on->format('Y-m-d');
        $endsOn = $validated['ends_on'] ?? $model->ends_on->format('Y-m-d');

        if ($startsOn >= $endsOn) {
            return response()->json([
                'message' => 'Tanggal selesai semester harus setelah tanggal mulai.',
                'errors' => ['ends_on' => ['Tanggal selesai harus setelah tanggal mulai.']],
            ], 422);
        }

        $updated = DB::transaction(function () use ($currentTeam, $model, $validated): Semester {
            Team::query()->whereKey($currentTeam->id)->lockForUpdate()->firstOrFail();

            if (($validated['is_active'] ?? null) === true) {
                Semester::query()
                    ->where('team_id', $currentTeam->id)
                    ->whereKeyNot($model->id)
                    ->update(['is_active' => false]);

                AcademicYear::query()
                    ->where('team_id', $currentTeam->id)
                    ->whereKeyNot($model->academic_year_id)
                    ->update(['is_active' => false]);
                AcademicYear::query()
                    ->where('team_id', $currentTeam->id)
                    ->whereKey($model->academic_year_id)
                    ->update(['is_active' => true]);
            }

            $model->update($validated);

            return $model->fresh()->load('academicYear:id,name,is_active');
        });

        return response()->json([
            'data' => $updated,
            'message' => 'Semester berhasil diperbarui.',
        ]);
    }

    public function activate(Request $request, Team $currentTeam, int $semester): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $model = Semester::query()
            ->where('team_id', $currentTeam->id)
            ->findOrFail($semester);

        $activated = DB::transaction(function () use ($currentTeam, $model): Semester {
            Team::query()->whereKey($currentTeam->id)->lockForUpdate()->firstOrFail();

            Semester::query()
                ->where('team_id', $currentTeam->id)
                ->whereKeyNot($model->id)
                ->update(['is_active' => false]);

            AcademicYear::query()
                ->where('team_id', $currentTeam->id)
                ->whereKeyNot($model->academic_year_id)
                ->update(['is_active' => false]);
            AcademicYear::query()
                ->where('team_id', $currentTeam->id)
                ->whereKey($model->academic_year_id)
                ->update(['is_active' => true]);

            $model->update(['is_active' => true]);

            return $model->fresh()->load('academicYear:id,name,is_active');
        });

        return response()->json([
            'data' => $activated,
            'message' => "Semester {$activated->name} diaktifkan.",
        ]);
    }

    public function destroy(Request $request, Team $currentTeam, int $semester): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $model = Semester::query()
            ->where('team_id', $currentTeam->id)
            ->findOrFail($semester);

        if ($model->is_active) {
            return response()->json([
                'message' => 'Nonaktifkan semester terlebih dahulu sebelum mengarsipkan.',
            ], 409);
        }

        $model->delete();

        return response()->json(['message' => 'Semester diarsipkan.']);
    }

    private function authorizeAdmin(?User $actor, Team $team): void
    {
        abort_unless($actor instanceof User && $actor->schoolRole($team) === SchoolRole::Admin, 403);
    }
}
