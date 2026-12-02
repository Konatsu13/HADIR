<?php

namespace App\Services\Hadir;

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
    ): array {
        $sessions = AttendanceSession::query()
            ->with('schoolClass:id,name,grade')
            ->withCount([
                'records as hadir_count' => fn (Builder $query) => $query->where('status', 'hadir'),
                'records as izin_count' => fn (Builder $query) => $query->where('status', 'izin'),
                'records as alpa_count' => fn (Builder $query) => $query->where('status', 'alpa'),
                'records as late_count' => fn (Builder $query) => $query->where('late_minutes', '>', 0),
            ])
            ->where('team_id', $team->id)
            ->whereBetween('starts_at', [$from->startOfDay(), $to->endOfDay()])
            ->when($schoolClassId, fn (Builder $query) => $query->where('school_class_id', $schoolClassId))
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

        $records = $totals['hadir'] + $totals['izin'] + $totals['alpa'];

        return [
            'periode' => ['mulai' => $from->toDateString(), 'sampai' => $to->toDateString()],
            'jumlah_sesi' => $sessions->count(),
            'total' => $totals + [
                'catatan' => $records,
                'persentase_hadir' => $records > 0
                    ? round(($totals['hadir'] / $records) * 100, 1)
                    : 0.0,
            ],
            'per_kelas' => array_values($perClass),
            'per_hari' => array_values($perDay),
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
