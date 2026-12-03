<?php

namespace App\Services\Hadir;

use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\Team;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;

class AttendanceSummaryService
{
    /** @return array<string, mixed> */
    public function summarize(
        Team $team,
        CarbonImmutable $from,
        CarbonImmutable $to,
        ?User $teacher = null,
        ?int $schoolClassId = null,
        ?int $academicYearId = null,
        ?int $semesterId = null,
        ?int $studentId = null,
        ?string $sessionType = null,
    ): array {
        $sessions = AttendanceSession::query()
            ->with('schoolClass:id,name,grade')
            ->withCount([
                'records as hadir_count' => fn (Builder $query) => $query
                    ->where('status', 'hadir')
                    ->when($studentId, fn (Builder $q) => $q->where('student_id', $studentId)),
                'records as izin_count' => fn (Builder $query) => $query
                    ->where('status', 'izin')
                    ->when($studentId, fn (Builder $q) => $q->where('student_id', $studentId)),
                'records as alpa_count' => fn (Builder $query) => $query
                    ->where('status', 'alpa')
                    ->when($studentId, fn (Builder $q) => $q->where('student_id', $studentId)),
                'records as late_count' => fn (Builder $query) => $query
                    ->where('late_minutes', '>', 0)
                    ->when($studentId, fn (Builder $q) => $q->where('student_id', $studentId)),
            ])
            ->where('team_id', $team->id)
            ->whereBetween('starts_at', [$from->startOfDay(), $to->endOfDay()])
            ->when($schoolClassId, fn (Builder $query) => $query->where('school_class_id', $schoolClassId))
            ->when($academicYearId, fn (Builder $query) => $query->where('academic_year_id', $academicYearId))
            ->when($semesterId, fn (Builder $query) => $query->where('semester_id', $semesterId))
            ->when($sessionType, fn (Builder $query) => $query->where('session_type', $sessionType))
            ->when($teacher, fn (Builder $query) => $query->whereHas(
                'schoolClass.teachers',
                fn (Builder $teacherQuery) => $teacherQuery->whereKey($teacher->id),
            ))
            ->get();

        $totals = ['hadir' => 0, 'izin' => 0, 'alpa' => 0, 'terlambat' => 0];
        $perClass = [];
        $perDay = [];

        foreach ($sessions as $session) {
            $className = $session->schoolClass?->name ?? 'Kelas diarsipkan';
            $date = $session->starts_at->setTimezone(config('app.timezone'))->toDateString();
            $counts = [
                'hadir' => $session->hadir_count,
                'izin' => $session->izin_count,
                'alpa' => $session->alpa_count,
                'terlambat' => $session->late_count,
            ];

            foreach ($counts as $key => $value) {
                $totals[$key] += $value;
            }

            $this->incrementGroup($perClass, $className, $counts);
            $this->incrementGroup($perDay, $date, $counts);
        }

        $sessionIds = $sessions->modelKeys();
        $perStudent = [];

        if ($sessionIds !== []) {
            $records = AttendanceRecord::query()
                ->with(['student:id,student_number,name,school_class_id', 'student.schoolClass:id,name'])
                ->whereIn('attendance_session_id', $sessionIds)
                ->when($studentId, fn (Builder $q) => $q->where('student_id', $studentId))
                ->get();

            foreach ($records as $record) {
                $student = $record->student;
                if ($student === null) {
                    continue;
                }

                $sid = $student->id;
                if (! isset($perStudent[$sid])) {
                    $perStudent[$sid] = [
                        'student_id' => $sid,
                        'student_number' => $student->student_number,
                        'name' => $student->name,
                        'class_name' => $student->schoolClass?->name ?? '—',
                        'hadir' => 0,
                        'izin' => 0,
                        'alpa' => 0,
                        'terlambat' => 0,
                        'catatan' => 0,
                        'persentase_hadir' => 0.0,
                        'predikat' => 'Belum ada catatan',
                    ];
                }

                if (in_array($record->status, ['hadir', 'izin', 'alpa'], true)) {
                    $perStudent[$sid][$record->status]++;
                    $perStudent[$sid]['catatan']++;
                }

                if ($record->late_minutes > 0) {
                    $perStudent[$sid]['terlambat']++;
                }
            }

            foreach ($perStudent as &$row) {
                $pct = $row['catatan'] > 0
                    ? round(($row['hadir'] / $row['catatan']) * 100, 1)
                    : 0.0;
                $row['persentase_hadir'] = $pct;
                $row['predikat'] = match (true) {
                    $row['catatan'] === 0 => 'Belum ada catatan',
                    $pct >= 95.0 => 'Sangat Baik',
                    $pct >= 85.0 => 'Baik',
                    $pct >= 75.0 => 'Cukup',
                    default => 'Perlu Perhatian',
                };
            }
            unset($row);

            usort($perStudent, fn (array $a, array $b) => strcmp($a['name'], $b['name']));
        }

        $recordsCount = $totals['hadir'] + $totals['izin'] + $totals['alpa'];

        return [
            'periode' => ['mulai' => $from->toDateString(), 'sampai' => $to->toDateString()],
            'jumlah_sesi' => $sessions->count(),
            'total' => $totals + [
                'catatan' => $recordsCount,
                'persentase_hadir' => $recordsCount > 0
                    ? round(($totals['hadir'] / $recordsCount) * 100, 1)
                    : 0.0,
            ],
            'per_kelas' => array_values($perClass),
            'per_hari' => array_values($perDay),
            'per_siswa' => array_values($perStudent),
        ];
    }

    /**
     * @param  array<string, array<string, int|string>>  $groups
     * @param  array{hadir: int, izin: int, alpa: int, terlambat: int}  $counts
     */
    private function incrementGroup(array &$groups, string $label, array $counts): void
    {
        $groups[$label] ??= ['label' => $label, 'hadir' => 0, 'izin' => 0, 'alpa' => 0, 'terlambat' => 0];

        foreach ($counts as $key => $value) {
            $groups[$label][$key] += $value;
        }
    }
}
