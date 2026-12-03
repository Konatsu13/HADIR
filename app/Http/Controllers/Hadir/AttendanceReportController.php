<?php

namespace App\Http\Controllers\Hadir;

use App\Enums\SchoolRole;
use App\Http\Controllers\Controller;
use App\Models\AttendanceSession;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\Team;
use App\Services\Hadir\AttendanceAiService;
use App\Services\Hadir\AttendanceSummaryService;
use Carbon\CarbonImmutable;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AttendanceReportController extends Controller
{
    public function index(
        Request $request,
        Team $currentTeam,
        AttendanceSummaryService $summaries,
    ): JsonResponse {
        Gate::authorize('viewAny', [AttendanceSession::class, $currentTeam]);
        [$from, $to, $schoolClassId, $academicYearId, $semesterId, $studentId, $sessionType] = $this->filters($request, $currentTeam);

        return response()->json([
            'data' => $summaries->summarize(
                $currentTeam,
                $from,
                $to,
                $request->user()->schoolRole($currentTeam) === SchoolRole::Teacher
                    ? $request->user()
                    : null,
                $schoolClassId,
                $academicYearId,
                $semesterId,
                $studentId,
                $sessionType,
            ),
        ]);
    }

    public function export(
        Request $request,
        Team $currentTeam,
        AttendanceSummaryService $summaries,
    ): Response {
        Gate::authorize('viewAny', [AttendanceSession::class, $currentTeam]);
        [$from, $to, $schoolClassId, $academicYearId, $semesterId, $studentId, $sessionType] = $this->filters($request, $currentTeam);

        $summary = $summaries->summarize(
            $currentTeam,
            $from,
            $to,
            $request->user()->schoolRole($currentTeam) === SchoolRole::Teacher
                ? $request->user()
                : null,
            $schoolClassId,
            $academicYearId,
            $semesterId,
            $studentId,
            $sessionType,
        );

        $rows = [
            ['NIS', 'Nama Siswa', 'Kelas', 'Hadir', 'Izin', 'Alpa', 'Terlambat', 'Total Catatan', 'Persentase Hadir (%)', 'Predikat', 'Periode'],
        ];

        $periodLabel = $summary['periode']['mulai'].' s.d. '.$summary['periode']['sampai'];
        foreach ($summary['per_siswa'] as $studentRow) {
            $rows[] = [
                $this->csvSafe((string) $studentRow['student_number']),
                $this->csvSafe((string) $studentRow['name']),
                $this->csvSafe((string) $studentRow['class_name']),
                (string) $studentRow['hadir'],
                (string) $studentRow['izin'],
                (string) $studentRow['alpa'],
                (string) $studentRow['terlambat'],
                (string) $studentRow['catatan'],
                (string) $studentRow['persentase_hadir'],
                $this->csvSafe((string) $studentRow['predikat']),
                $this->csvSafe($periodLabel),
            ];
        }

        $stream = fopen('php://temp', 'r+');
        if ($stream === false) {
            abort(500, 'Gagal membuat file ekspor CSV.');
        }

        fwrite($stream, "\xEF\xBB\xBF");
        foreach ($rows as $row) {
            fputcsv($stream, $row);
        }
        rewind($stream);
        $csv = stream_get_contents($stream) ?: '';
        fclose($stream);

        return response($csv, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="rapor-kehadiran-'.$from->toDateString().'-'.$to->toDateString().'.csv"',
        ]);
    }

    public function ai(
        Request $request,
        Team $currentTeam,
        AttendanceSummaryService $summaries,
        AttendanceAiService $ai,
    ): JsonResponse {
        Gate::authorize('viewAny', [AttendanceSession::class, $currentTeam]);
        [$from, $to, $schoolClassId, $academicYearId, $semesterId, $studentId, $sessionType] = $this->filters($request, $currentTeam);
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
            $academicYearId,
            $semesterId,
            $studentId,
            $sessionType,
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

    /**
     * @return array{CarbonImmutable, CarbonImmutable, int|null, int|null, int|null, int|null, string|null}
     */
    private function filters(Request $request, Team $team): array
    {
        $validated = $request->validate([
            'from' => ['sometimes', 'date_format:Y-m-d'],
            'to' => ['sometimes', 'date_format:Y-m-d'],
            'school_class_id' => ['sometimes', 'nullable', 'integer', 'exists:school_classes,id'],
            'academic_year_id' => ['sometimes', 'nullable', 'integer', Rule::exists('academic_years', 'id')->where('team_id', $team->id)],
            'semester_id' => ['sometimes', 'nullable', 'integer', Rule::exists('semesters', 'id')->where('team_id', $team->id)],
            'student_id' => ['sometimes', 'nullable', 'integer', Rule::exists('students', 'id')->where('team_id', $team->id)],
            'session_type' => ['sometimes', 'nullable', 'string', 'in:arrival,departure'],
        ]);

        $from = CarbonImmutable::parse($validated['from'] ?? now()->subDays(6)->toDateString(), config('app.timezone'));
        $to = CarbonImmutable::parse($validated['to'] ?? now()->toDateString(), config('app.timezone'));

        if ($from->greaterThan($to)) {
            throw ValidationException::withMessages(['from' => 'Tanggal mulai harus sebelum tanggal akhir.']);
        }

        $classId = isset($validated['school_class_id']) ? (int) $validated['school_class_id'] : null;
        if ($classId !== null) {
            $schoolClass = SchoolClass::query()->where('team_id', $team->id)->findOrFail($classId);
            Gate::authorize('view', $schoolClass);
        }

        $studentId = isset($validated['student_id']) ? (int) $validated['student_id'] : null;
        if ($studentId !== null) {
            $student = Student::query()->with('schoolClass')->where('team_id', $team->id)->findOrFail($studentId);
            Gate::authorize('view', $student);
        }

        return [
            $from,
            $to,
            $classId,
            isset($validated['academic_year_id']) ? (int) $validated['academic_year_id'] : null,
            isset($validated['semester_id']) ? (int) $validated['semester_id'] : null,
            $studentId,
            $validated['session_type'] ?? null,
        ];
    }

    private function csvSafe(string $value): string
    {
        if ($value !== '' && in_array($value[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            return "'".$value;
        }

        return $value;
    }
}
