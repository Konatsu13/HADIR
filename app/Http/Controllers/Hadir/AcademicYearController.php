<?php

namespace App\Http\Controllers\Hadir;

use App\Enums\SchoolRole;
use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\Team;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AcademicYearController extends Controller
{
    public function index(Request $request, Team $currentTeam): JsonResponse
    {
        $role = $request->user()?->schoolRole($currentTeam);
        abort_unless(in_array($role, [SchoolRole::Admin, SchoolRole::Teacher], true), 403);

        $years = AcademicYear::query()
            ->where('team_id', $currentTeam->id)
            ->with(['semesters' => fn ($query) => $query->orderBy('number')])
            ->orderByDesc('is_active')
            ->orderByDesc('starts_on')
            ->get();

        return response()->json(['data' => $years]);
    }

    public function store(Request $request, Team $currentTeam): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'max:60',
                Rule::unique('academic_years', 'name')
                    ->where('team_id', $currentTeam->id)
                    ->whereNull('deleted_at'),
            ],
            'starts_on' => ['required', 'date'],
            'ends_on' => ['required', 'date', 'after:starts_on'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $year = DB::transaction(function () use ($currentTeam, $validated): AcademicYear {
            Team::query()->whereKey($currentTeam->id)->lockForUpdate()->firstOrFail();

            $activate = (bool) ($validated['is_active'] ?? false);
            if ($activate) {
                AcademicYear::query()
                    ->where('team_id', $currentTeam->id)
                    ->where('is_active', true)
                    ->update(['is_active' => false]);
            }

            return AcademicYear::query()->create([
                'team_id' => $currentTeam->id,
                'name' => trim($validated['name']),
                'starts_on' => $validated['starts_on'],
                'ends_on' => $validated['ends_on'],
                'is_active' => $activate,
            ]);
        });

        return response()->json([
            'data' => $year->load('semesters'),
            'message' => 'Tahun ajaran berhasil ditambahkan.',
        ], 201);
    }

    public function update(Request $request, Team $currentTeam, int $academicYear): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $model = AcademicYear::query()
            ->where('team_id', $currentTeam->id)
            ->findOrFail($academicYear);

        $validated = $request->validate([
            'name' => [
                'sometimes',
                'required',
                'string',
                'max:60',
                Rule::unique('academic_years', 'name')
                    ->where('team_id', $currentTeam->id)
                    ->whereNull('deleted_at')
                    ->ignore($model->id),
            ],
            'starts_on' => ['sometimes', 'required', 'date'],
            'ends_on' => ['sometimes', 'required', 'date'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $startsOn = $validated['starts_on'] ?? $model->starts_on->format('Y-m-d');
        $endsOn = $validated['ends_on'] ?? $model->ends_on->format('Y-m-d');

        if ($startsOn >= $endsOn) {
            return response()->json([
                'message' => 'Tanggal selesai tahun ajaran harus setelah tanggal mulai.',
                'errors' => ['ends_on' => ['Tanggal selesai harus setelah tanggal mulai.']],
            ], 422);
        }

        $updated = DB::transaction(function () use ($currentTeam, $model, $validated): AcademicYear {
            Team::query()->whereKey($currentTeam->id)->lockForUpdate()->firstOrFail();

            if (($validated['is_active'] ?? null) === true) {
                AcademicYear::query()
                    ->where('team_id', $currentTeam->id)
                    ->whereKeyNot($model->id)
                    ->update(['is_active' => false]);
            }

            if (($validated['is_active'] ?? null) === false && $model->is_active) {
                $model->semesters()->update(['is_active' => false]);
            }

            $model->update($validated);

            return $model->fresh()->load('semesters');
        });

        return response()->json([
            'data' => $updated,
            'message' => 'Tahun ajaran berhasil diperbarui.',
        ]);
    }

    public function activate(Request $request, Team $currentTeam, int $academicYear): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $model = AcademicYear::query()
            ->where('team_id', $currentTeam->id)
            ->findOrFail($academicYear);

        $activated = DB::transaction(function () use ($currentTeam, $model): AcademicYear {
            Team::query()->whereKey($currentTeam->id)->lockForUpdate()->firstOrFail();

            AcademicYear::query()
                ->where('team_id', $currentTeam->id)
                ->whereKeyNot($model->id)
                ->update(['is_active' => false]);

            $model->update(['is_active' => true]);

            return $model->fresh()->load('semesters');
        });

        return response()->json([
            'data' => $activated,
            'message' => "Tahun ajaran {$activated->name} diaktifkan.",
        ]);
    }

    public function deactivate(Request $request, Team $currentTeam, int $academicYear): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $model = AcademicYear::query()
            ->where('team_id', $currentTeam->id)
            ->findOrFail($academicYear);

        DB::transaction(function () use ($model): void {
            $model->update(['is_active' => false]);
            $model->semesters()->update(['is_active' => false]);
        });

        return response()->json([
            'data' => $model->fresh()->load('semesters'),
            'message' => "Tahun ajaran {$model->name} dinonaktifkan.",
        ]);
    }

    public function destroy(Request $request, Team $currentTeam, int $academicYear): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $model = AcademicYear::query()
            ->where('team_id', $currentTeam->id)
            ->findOrFail($academicYear);

        if ($model->is_active) {
            return response()->json([
                'message' => 'Nonaktifkan tahun ajaran terlebih dahulu sebelum mengarsipkan.',
            ], 409);
        }

        $model->delete();

        return response()->json(['message' => 'Tahun ajaran diarsipkan.']);
    }

    private function authorizeAdmin(?User $actor, Team $team): void
    {
        abort_unless($actor instanceof User && $actor->schoolRole($team) === SchoolRole::Admin, 403);
    }
}
