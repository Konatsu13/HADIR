<?php

namespace App\Http\Controllers\Hadir;

use App\Enums\SchoolRole;
use App\Http\Controllers\Controller;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\Student;
use App\Models\Team;
use App\Services\Hadir\HadirNotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;

class AttendanceScanController extends Controller
{
    public function show(Request $request, Team $currentTeam): InertiaResponse
    {
        abort_unless($request->user()->schoolRole($currentTeam) === SchoolRole::Student, 403);

        return Inertia::render('hadir/scan', [
            'team' => ['name' => $currentTeam->name, 'slug' => $currentTeam->slug],
        ]);
    }

    public function store(
        Request $request,
        Team $currentTeam,
        HadirNotificationService $notifications,
    ): JsonResponse {
        abort_unless($request->user()->schoolRole($currentTeam) === SchoolRole::Student, 403);

        $validated = $request->validate([
            'token' => ['required', 'string', 'size:64', 'regex:/^[A-Za-z0-9]+$/'],
        ]);

        $studentProfile = Student::query()
            ->with(['user', 'schoolClass:id,name'])
            ->where('team_id', $currentTeam->id)
            ->where('user_id', $request->user()->id)
            ->where('is_active', true)
            ->firstOrFail();

        /** @var array{session: AttendanceSession, record: AttendanceRecord} $result */
        $result = DB::transaction(function () use ($currentTeam, $studentProfile, $validated, $request): array {
            $session = AttendanceSession::query()
                ->with(['schoolClass:id,name', 'subject:id,name'])
                ->where('team_id', $currentTeam->id)
                ->where('qr_token_hash', hash('sha256', $validated['token']))
                ->where('status', 'open')
                ->where('qr_expires_at', '>', now())
                ->lockForUpdate()
                ->firstOrFail();

            if ($session->starts_at->isFuture() || $session->ends_at->isPast()) {
                throw ValidationException::withMessages([
                    'token' => 'Sesi presensi belum dimulai atau sudah berakhir.',
                ]);
            }

            if ($studentProfile->school_class_id !== $session->school_class_id) {
                abort(403, 'QR sesi ini bukan untuk kelas Anda.');
            }

            $record = AttendanceRecord::query()
                ->where('attendance_session_id', $session->id)
                ->where('student_id', $studentProfile->id)
                ->lockForUpdate()
                ->first();

            abort_if($record !== null && $record->checked_in_at !== null, 409, 'Presensi untuk sesi ini sudah tercatat.');

            $checkedInAt = now();
            $lateMinutes = $checkedInAt->greaterThan($session->starts_at)
                ? (int) floor($session->starts_at->diffInSeconds($checkedInAt) / 60)
                : 0;

            if ($record === null) {
                $record = AttendanceRecord::query()->create([
                    'attendance_session_id' => $session->id,
                    'student_id' => $studentProfile->id,
                    'status' => 'hadir',
                    'checked_in_at' => $checkedInAt,
                    'late_minutes' => $lateMinutes,
                    'source' => 'qr',
                    'recorded_by' => $request->user()->id,
                ]);
            } else {
                $record->update([
                    'status' => 'hadir',
                    'checked_in_at' => $checkedInAt,
                    'late_minutes' => $lateMinutes,
                    'source' => 'qr',
                    'recorded_by' => $request->user()->id,
                ]);
                $record = $record->fresh();
            }

            return ['session' => $session, 'record' => $record];
        });

        $session = $result['session'];
        $record = $result['record'];
        $typeLabel = $session->session_type === 'departure' ? 'Kepulangan' : 'Kedatangan';
        $subjectText = $session->subject ? " ({$session->subject->name})" : '';
        $lateText = $record->late_minutes > 0 ? " Terlambat {$record->late_minutes} menit." : '';

        $notifications->notifyStudentAndParents(
            $currentTeam,
            $studentProfile,
            'attendance_recorded',
            "Presensi {$typeLabel} tercatat",
            "{$studentProfile->name} telah melakukan presensi {$typeLabel} kelas {$session->schoolClass->name}{$subjectText}.{$lateText}",
            "Pemindaian QR {$typeLabel} kelas {$session->schoolClass->name}{$subjectText} berhasil.{$lateText}",
            route('hadir.student.home'),
            route('hadir.parent.home', ['student_id' => $studentProfile->id]),
            [
                'attendance_session_id' => $session->id,
                'session_type' => $session->session_type,
                'late_minutes' => $record->late_minutes,
            ],
        );

        return response()->json([
            'message' => 'Presensi berhasil tercatat.',
            'data' => [
                'session_type' => $session->session_type,
                'session_type_label' => $typeLabel,
                'class_name' => $session->schoolClass->name,
                'subject_name' => $session->subject?->name,
                'checked_in_at' => $record->checked_in_at?->toIso8601String(),
                'late_minutes' => $record->late_minutes,
            ],
        ]);
    }
}
