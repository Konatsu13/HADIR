<?php

namespace App\Http\Controllers\Hadir;

use App\Enums\SchoolRole;
use App\Http\Controllers\Controller;
use App\Models\AttendanceSession;
use App\Models\SchoolClass;
use App\Models\Team;
use App\Services\Hadir\AttendanceAiService;
use App\Services\Hadir\AttendanceSummaryService;
use Carbon\CarbonImmutable;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class AttendanceReportController extends Controller
{
    public function index(
        Request $request,
        Team $currentTeam,
        AttendanceSummaryService $summaries,
    ): JsonResponse {
        Gate::authorize('viewAny', [AttendanceSession::class, $currentTeam]);
        [$from, $to, $schoolClassId] = $this->filters($request, $currentTeam);

        return response()->json([
            'data' => $summaries->summarize(
                $currentTeam,
                $from,
                $to,
                $request->user()->schoolRole($currentTeam) === SchoolRole::Teacher
                    ? $request->user()
                    : null,
                $schoolClassId,
            ),
        ]);
    }

    public function ai(
        Request $request,
        Team $currentTeam,
        AttendanceSummaryService $summaries,
        AttendanceAiService $ai,
    ): JsonResponse {
        Gate::authorize('viewAny', [AttendanceSession::class, $currentTeam]);
        [$from, $to, $schoolClassId] = $this->filters($request, $currentTeam);
        $days = $from->diffInDays($to);

        if ($days > config('hadir.ai.max_report_days')) {
            throw ValidationException::withMessages([
                'to' => 'Rentang rekap AI maksimal '.config('hadir.ai.max_report_days').' hari.',
            ]);
        }

        $summary = $summaries->summarize(
            $currentTeam,
            $from,
            $to,
            $request->user()->schoolRole($currentTeam) === SchoolRole::Teacher
                ? $request->user()
                : null,
            $schoolClassId,
        );

        try {
            return response()->json(['data' => $ai->summarize($summary)]);
        } catch (\RuntimeException $exception) {
            return response()->json([
                'message' => 'Ringkasan AI belum tersedia. Periksa konfigurasi provider dan API key di server.',
                'configuration_error' => $exception->getMessage(),
            ], 503);
        } catch (RequestException) {
            return response()->json(['message' => 'Provider AI tidak merespons. Coba lagi nanti.'], 502);
        }
    }

    /** @return array{CarbonImmutable, CarbonImmutable, int|null} */
    private function filters(Request $request, Team $team): array
    {
        $validated = $request->validate([
            'from' => ['sometimes', 'date_format:Y-m-d'],
            'to' => ['sometimes', 'date_format:Y-m-d'],
            'school_class_id' => ['sometimes', 'nullable', 'integer', 'exists:school_classes,id'],
        ]);

        $from = CarbonImmutable::parse($validated['from'] ?? now()->subDays(6)->toDateString(), config('app.timezone'));
        $to = CarbonImmutable::parse($validated['to'] ?? now()->toDateString(), config('app.timezone'));

        if ($from->greaterThan($to)) {
            throw ValidationException::withMessages(['from' => 'Tanggal mulai harus sebelum tanggal akhir.']);
        }

        $classId = $validated['school_class_id'] ?? null;
        if ($classId !== null) {
            $schoolClass = SchoolClass::query()->where('team_id', $team->id)->findOrFail($classId);
            Gate::authorize('view', $schoolClass);
        }

        return [$from, $to, $classId];
    }
}
