<?php

namespace App\Services\Hadir;

use App\Models\AcademicYear;
use App\Models\AttendanceAppeal;
use App\Models\AttendanceRecord;
use App\Models\HadirNotification;
use App\Models\Schedule;
use App\Models\Semester;
use App\Models\Student;
use App\Models\Team;
use App\Models\User;

class PortalStudentDataService
{
    /**
     * @return array<string, mixed>
     */
    public function buildForStudent(Team $team, Student $student): array
    {
        $activeYear = AcademicYear::query()
            ->where('team_id', $team->id)
            ->where('is_active', true)
            ->first();
        $activeSemester = Semester::query()
            ->where('team_id', $team->id)
            ->where('is_active', true)
            ->first();

        $schedules = $student->school_class_id !== null
            ? Schedule::query()
                ->where('team_id', $team->id)
                ->where('school_class_id', $student->school_class_id)
                ->where('is_active', true)
                ->when($activeYear !== null, fn ($q) => $q->where('academic_year_id', $activeYear->id))
                ->when($activeSemester !== null, fn ($q) => $q->where('semester_id', $activeSemester->id))
                ->with(['subject:id,code,name', 'teacher:id,name', 'schoolClass:id,name'])
                ->orderBy('day_of_week')
                ->orderBy('start_time')
                ->get()
                ->map(fn (Schedule $schedule) => [
                    'id' => $schedule->id,
                    'day_of_week' => $schedule->day_of_week,
                    'start_time' => $schedule->start_time,
                    'end_time' => $schedule->end_time,
                    'room' => $schedule->room,
                    'subject_code' => $schedule->subject?->code,
                    'subject_name' => $schedule->subject?->name,
                    'teacher_name' => $schedule->teacher?->name,
                    'class_name' => $schedule->schoolClass?->name,
                ])
                ->values()
            : collect();

        $records = AttendanceRecord::query()
            ->where('student_id', $student->id)
            ->whereHas('attendanceSession', fn ($q) => $q->where('team_id', $team->id))
            ->with([
                'attendanceSession:id,school_class_id,starts_at,ends_at,status,session_type,subject_id',
                'attendanceSession.schoolClass:id,name',
                'attendanceSession.subject:id,code,name',
                'appeals:id,attendance_record_id,status,requested_status',
            ])
            ->latest('id')
            ->limit(50)
            ->get();

        $allCounts = AttendanceRecord::query()
            ->where('student_id', $student->id)
            ->whereHas('attendanceSession', fn ($q) => $q->where('team_id', $team->id))
            ->get(['status', 'late_minutes']);

        $hadir = $allCounts->where('status', 'hadir')->count();
        $izin = $allCounts->where('status', 'izin')->count();
        $alpa = $allCounts->where('status', 'alpa')->count();
        $terlambat = $allCounts->where('late_minutes', '>', 0)->count();
        $total = $hadir + $izin + $alpa;
        $persentase = $total > 0 ? round(($hadir / $total) * 100, 1) : 0.0;

        $appeals = AttendanceAppeal::query()
            ->where('team_id', $team->id)
            ->where('student_id', $student->id)
            ->with([
                'attendanceRecord:id,attendance_session_id,status',
                'attendanceRecord.attendanceSession:id,starts_at,session_type,subject_id',
                'attendanceRecord.attendanceSession.subject:id,code,name',
                'reviewer:id,name',
            ])
            ->latest()
            ->limit(30)
            ->get()
            ->map(fn (AttendanceAppeal $appeal) => [
                'id' => $appeal->id,
                'attendance_record_id' => $appeal->attendance_record_id,
                'current_status' => $appeal->attendanceRecord?->status,
                'requested_status' => $appeal->requested_status,
                'reason' => $appeal->reason,
                'status' => $appeal->status,
                'review_note' => $appeal->review_note,
                'reviewer_name' => $appeal->reviewer?->name,
                'reviewed_at' => $appeal->reviewed_at?->toIso8601String(),
                'created_at' => $appeal->created_at?->toIso8601String(),
                'session_date' => $appeal->attendanceRecord?->attendanceSession?->starts_at?->toIso8601String(),
                'session_type' => $appeal->attendanceRecord?->attendanceSession?->session_type,
                'subject_name' => $appeal->attendanceRecord?->attendanceSession?->subject?->name,
            ])
            ->values();

        return [
            'activePeriod' => [
                'academic_year' => $activeYear?->name,
                'semester' => $activeSemester?->name,
            ],
            'schedules' => $schedules,
            'attendanceHistory' => $records->map(fn (AttendanceRecord $record) => [
                'id' => $record->id,
                'status' => $record->status,
                'late_minutes' => $record->late_minutes,
                'checked_in_at' => $record->checked_in_at?->toIso8601String(),
                'source' => $record->source,
                'correction_reason' => $record->correction_reason,
                'session_id' => $record->attendance_session_id,
                'session_type' => $record->attendanceSession?->session_type ?? 'arrival',
                'starts_at' => $record->attendanceSession?->starts_at?->toIso8601String(),
                'class_name' => $record->attendanceSession?->schoolClass?->name,
                'subject_name' => $record->attendanceSession?->subject?->name,
                'has_pending_appeal' => $record->appeals->contains('status', 'pending'),
            ])->values(),
            'summary' => [
                'hadir' => $hadir,
                'izin' => $izin,
                'alpa' => $alpa,
                'terlambat' => $terlambat,
                'catatan' => $total,
                'persentase_hadir' => $persentase,
                'predikat' => match (true) {
                    $total === 0 => 'Belum ada catatan',
                    $persentase >= 95.0 => 'Sangat Baik',
                    $persentase >= 85.0 => 'Baik',
                    $persentase >= 75.0 => 'Cukup',
                    default => 'Perlu Perhatian',
                },
            ],
            'appeals' => $appeals,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function notificationsForUser(Team $team, User $user): array
    {
        $items = HadirNotification::query()
            ->where('team_id', $team->id)
            ->where('user_id', $user->id)
            ->latest()
            ->limit(25)
            ->get();

        $unreadCount = HadirNotification::query()
            ->where('team_id', $team->id)
            ->where('user_id', $user->id)
            ->whereNull('read_at')
            ->count();

        return [
            'items' => $items,
            'unreadCount' => $unreadCount,
        ];
    }
}
