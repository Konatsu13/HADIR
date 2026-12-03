<?php

namespace App\Http\Controllers\Hadir;

use App\Enums\SchoolRole;
use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\AttendanceRecord;
use App\Models\AttendanceRecordEdit;
use App\Models\AttendanceSession;
use App\Models\Membership;
use App\Models\Schedule;
use App\Models\SchoolClass;
use App\Models\Semester;
use App\Models\Team;
use App\Services\Hadir\HadirNotificationService;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AttendanceSessionController extends Controller
{
    public function show(Request $request, Team $currentTeam, int $attendanceSession): JsonResponse
    {
        $session = AttendanceSession::query()
            ->where('team_id', $currentTeam->id)
            ->with([
                'schoolClass:id,name,grade',
                'subject:id,code,name',
                'schedule:id,day_of_week,start_time,end_time,room',
                'records.student:id,student_number,name',
                'records.edits' => fn ($query) => $query->with('editor:id,name')->latest(),
            ])
            ->findOrFail($attendanceSession);
        Gate::authorize('view', $session);

        $recordsByStudentId = $session->records->keyBy('student_id');
        $roster = $session->schoolClass->students()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'student_number', 'name'])
            ->map(function ($student) use ($recordsByStudentId): array {
                $record = $recordsByStudentId->get($student->id);

                return [
                    'student' => [
                        'id' => $student->id,
                        'student_number' => $student->student_number,
                        'name' => $student->name,
                    ],
                    'record' => $record ? [
                        'id' => $record->id,
                        'status' => $record->status,
                        'late_minutes' => $record->late_minutes,
                        'checked_in_at' => $record->checked_in_at?->toIso8601String(),
                        'source' => $record->source,
                        'correction_reason' => $record->correction_reason,
                        'edits' => $record->edits->map(fn (AttendanceRecordEdit $edit) => [
                            'id' => $edit->id,
                            'before_status' => $edit->before_status,
                            'after_status' => $edit->after_status,
                            'reason' => $edit->reason,
                            'changed_by_name' => $edit->editor?->name,
                            'created_at' => $edit->created_at?->toIso8601String(),
                        ])->values(),
                    ] : null,
                ];
            })
            ->values();

        return response()->json([
            'data' => $session,
            'roster' => $roster,
        ]);
    }

    public function store(Request $request, Team $currentTeam): JsonResponse
    {
        $validated = $request->validate([
            'school_class_id' => ['required_without:schedule_id', 'nullable', 'integer', 'exists:school_classes,id'],
            'schedule_id' => [
                'nullable',
                'integer',
                Rule::exists('schedules', 'id')->where('team_id', $currentTeam->id)->whereNull('deleted_at'),
            ],
            'session_type' => ['sometimes', 'string', 'in:arrival,departure'],
            'starts_at' => ['required', 'date', 'before_or_equal:now'],
            'ends_at' => ['required', 'date', 'after:starts_at', 'after:now'],
        ]);

        $schedule = null;
        if (! empty($validated['schedule_id'])) {
            $schedule = Schedule::query()
                ->where('team_id', $currentTeam->id)
                ->findOrFail($validated['schedule_id']);
        }

        $schoolClassId = $schedule?->school_class_id ?? (int) $validated['school_class_id'];
        $schoolClass = SchoolClass::query()
            ->where('team_id', $currentTeam->id)
            ->findOrFail($schoolClassId);

        Gate::authorize('create', [AttendanceSession::class, $schoolClass]);

        if (
            $schedule !== null
            && $request->user()->schoolRole($currentTeam) === SchoolRole::Teacher
            && $schedule->teacher_id !== $request->user()->id
            && ! $schoolClass->teachers()->whereKey($request->user()->id)->exists()
        ) {
            abort(403, 'Anda tidak ditugaskan pada jadwal ini.');
        }

        $sessionType = $validated['session_type'] ?? 'arrival';
        $startsAt = CarbonImmutable::parse($validated['starts_at'], config('app.timezone'));
        $endsAt = CarbonImmutable::parse($validated['ends_at'], config('app.timezone'));
        $activeStudents = $schoolClass->students()->where('is_active', true)->get();

        if ($activeStudents->isEmpty()) {
            throw ValidationException::withMessages([
                'school_class_id' => 'Kelas belum memiliki siswa aktif.',
            ]);
        }

        $activeAcademicYearId = $schedule?->academic_year_id
            ?? AcademicYear::query()->where('team_id', $currentTeam->id)->where('is_active', true)->value('id');
        $activeSemesterId = $schedule?->semester_id
            ?? Semester::query()->where('team_id', $currentTeam->id)->where('is_active', true)->value('id');

        $session = DB::transaction(function () use (
            $schoolClass,
            $currentTeam,
            $request,
            $startsAt,
            $endsAt,
            $sessionType,
            $schedule,
            $activeAcademicYearId,
            $activeSemesterId,
        ): AttendanceSession {
            SchoolClass::query()->whereKey($schoolClass->id)->lockForUpdate()->firstOrFail();

            $overlaps = AttendanceSession::query()
                ->where('school_class_id', $schoolClass->id)
                ->where('session_type', $sessionType)
                ->where('status', 'open')
                ->where('starts_at', '<', $endsAt)
                ->where('ends_at', '>', $startsAt)
                ->exists();

            if ($overlaps) {
                throw ValidationException::withMessages([
                    'school_class_id' => 'Waktu sesi bertabrakan dengan sesi aktif lain untuk jenis sesi yang sama.',
                ]);
            }

            return AttendanceSession::query()->create([
                'team_id' => $currentTeam->id,
                'school_class_id' => $schoolClass->id,
                'created_by' => $request->user()->id,
                'starts_at' => $startsAt,
                'ends_at' => $endsAt,
                'status' => 'open',
                'session_type' => $sessionType,
                'schedule_id' => $schedule?->id,
                'academic_year_id' => $activeAcademicYearId,
                'semester_id' => $activeSemesterId,
                'subject_id' => $schedule?->subject_id,
            ]);
        });

        return response()->json([
            'data' => $session->load(['schoolClass:id,name', 'subject:id,code,name']),
        ], 201);
    }

    public function generateQr(Request $request, Team $currentTeam, int $attendanceSession): JsonResponse
    {
        $session = AttendanceSession::query()
            ->where('team_id', $currentTeam->id)
            ->findOrFail($attendanceSession);
        Gate::authorize('update', $session);

        abort_if($session->status !== 'open' || $session->ends_at->isPast(), 409, 'Sesi sudah ditutup.');

        $expiresAt = now()->addMinutes(config('hadir.attendance.qr_lifetime_minutes'));
        if ($expiresAt->greaterThan($session->ends_at)) {
            $expiresAt = $session->ends_at;
        }

        abort_if($expiresAt->isPast(), 409, 'Waktu sesi sudah berakhir.');

        $token = Str::random(64);
        $session->update([
            'qr_token_hash' => hash('sha256', $token),
            'qr_expires_at' => $expiresAt,
        ]);

        $scanPageUrl = route('hadir.scan.show', ['current_team' => $currentTeam->slug]);
        $renderer = new ImageRenderer(new RendererStyle(320, 8), new SvgImageBackEnd);
        $svg = (new Writer($renderer))->writeString($scanPageUrl.'#'.$token);

        return response()->json([
            'data' => [
                'attendance_session_id' => $session->id,
                'session_type' => $session->session_type,
                'qr_code' => 'data:image/svg+xml;base64,'.base64_encode($svg),
                'expires_at' => $expiresAt->toIso8601String(),
            ],
            'message' => 'QR dibuat. Token lama untuk sesi ini sudah dinonaktifkan.',
        ]);
    }

    public function close(
        Request $request,
        Team $currentTeam,
        int $attendanceSession,
        HadirNotificationService $notifications,
    ): JsonResponse {
        $session = AttendanceSession::query()
            ->where('team_id', $currentTeam->id)
            ->with(['schoolClass:id,name', 'subject:id,name'])
            ->findOrFail($attendanceSession);
        Gate::authorize('update', $session);

        abort_if($session->status === 'closed', 409, 'Sesi presensi sudah ditutup sebelumnya.');

        $absentStudents = DB::transaction(function () use ($session, $request) {
            $lockedSession = AttendanceSession::query()->lockForUpdate()->findOrFail($session->id);
            abort_if($lockedSession->status === 'closed', 409, 'Sesi presensi sudah ditutup sebelumnya.');

            $lockedSession->update([
                'status' => 'closed',
                'closed_at' => now(),
                'qr_token_hash' => null,
                'qr_expires_at' => null,
            ]);

            $recordedStudentIds = AttendanceRecord::query()
                ->where('attendance_session_id', $lockedSession->id)
                ->pluck('student_id')
                ->all();

            $missingStudents = $lockedSession->schoolClass
                ->students()
                ->with('user')
                ->where('is_active', true)
                ->whereNotIn('id', $recordedStudentIds)
                ->get();

            foreach ($missingStudents as $student) {
                AttendanceRecord::query()->create([
                    'attendance_session_id' => $lockedSession->id,
                    'student_id' => $student->id,
                    'status' => 'alpa',
                    'source' => 'system',
                    'recorded_by' => $request->user()->id,
                ]);
            }

            return $missingStudents;
        });

        $sessionTypeLabel = $session->session_type === 'departure' ? 'Kepulangan' : 'Kedatangan';
        foreach ($absentStudents as $student) {
            $notifications->notifyStudentAndParents(
                $currentTeam,
                $student,
                'session_closed',
                "Catatan Alpa ({$sessionTypeLabel})",
                "{$student->name} belum melakukan presensi {$sessionTypeLabel} pada kelas {$session->schoolClass->name} hingga sesi ditutup dan tercatat Alpa.",
                "Anda tercatat Alpa pada sesi {$sessionTypeLabel} kelas {$session->schoolClass->name}. Ajukan banding jika terjadi kekeliruan.",
                route('hadir.student.home'),
                route('hadir.parent.home', ['student_id' => $student->id]),
                ['attendance_session_id' => $session->id, 'session_type' => $session->session_type],
            );
        }

        Membership::query()
            ->with('user')
            ->where('team_id', $currentTeam->id)
            ->where('is_active', true)
            ->whereIn('school_role', [SchoolRole::Admin->value, SchoolRole::Teacher->value])
            ->get()
            ->each(function (Membership $membership) use ($notifications, $currentTeam, $session, $sessionTypeLabel): void {
                if ($membership->user !== null) {
                    $notifications->notifyUser(
                        $currentTeam,
                        $membership->user,
                        'session_closed',
                        "Rekap {$sessionTypeLabel} siap",
                        "Sesi {$sessionTypeLabel} {$session->schoolClass->name} telah ditutup. Rekap kelas sudah bisa dilihat di HADIR.",
                        route('hadir.workspace', ['current_team' => $currentTeam->slug]),
                        ['attendance_session_id' => $session->id],
                    );
                }
            });

        return response()->json([
            'message' => 'Sesi presensi ditutup. Siswa yang belum absen otomatis ditandai Alpa.',
        ]);
    }

    public function upsertStudentRecord(
        Request $request,
        Team $currentTeam,
        int $attendanceSession,
    ): JsonResponse {
        $session = AttendanceSession::query()
            ->where('team_id', $currentTeam->id)
            ->findOrFail($attendanceSession);
        Gate::authorize('update', $session);

        $validated = $request->validate([
            'student_id' => [
                'required',
                'integer',
                Rule::exists('students', 'id')
                    ->where('team_id', $currentTeam->id)
                    ->where('school_class_id', $session->school_class_id)
                    ->whereNull('deleted_at'),
            ],
            'status' => ['required', 'in:hadir,izin,alpa'],
            'reason' => ['required', 'string', 'min:5', 'max:500'],
        ]);

        $record = DB::transaction(function () use ($session, $validated, $request): AttendanceRecord {
            $existing = AttendanceRecord::query()
                ->where('attendance_session_id', $session->id)
                ->where('student_id', $validated['student_id'])
                ->lockForUpdate()
                ->first();

            $beforeStatus = $existing?->status ?? 'belum_absen';
            $checkedInAt = $validated['status'] === 'hadir' ? now() : null;
            $lateMinutes = $checkedInAt !== null && $checkedInAt->greaterThan($session->starts_at)
                ? (int) floor($session->starts_at->diffInSeconds($checkedInAt) / 60)
                : 0;

            if ($existing === null) {
                $record = AttendanceRecord::query()->create([
                    'attendance_session_id' => $session->id,
                    'student_id' => $validated['student_id'],
                    'status' => $validated['status'],
                    'checked_in_at' => $checkedInAt,
                    'late_minutes' => $lateMinutes,
                    'source' => 'manual',
                    'recorded_by' => $request->user()->id,
                    'correction_reason' => trim($validated['reason']),
                ]);
            } else {
                $existing->update([
                    'status' => $validated['status'],
                    'checked_in_at' => $checkedInAt,
                    'late_minutes' => $lateMinutes,
                    'source' => 'manual',
                    'recorded_by' => $request->user()->id,
                    'correction_reason' => trim($validated['reason']),
                ]);
                $record = $existing->fresh();
            }

            if ($beforeStatus !== $validated['status']) {
                AttendanceRecordEdit::query()->create([
                    'attendance_record_id' => $record->id,
                    'changed_by' => $request->user()->id,
                    'before_status' => $beforeStatus,
                    'after_status' => $validated['status'],
                    'reason' => trim($validated['reason']),
                ]);
            }

            return $record;
        });

        return response()->json([
            'data' => $record->load('edits.editor:id,name'),
            'message' => 'Catatan presensi disimpan dan tercatat di riwayat audit.',
        ]);
    }

    public function updateRecord(
        Request $request,
        Team $currentTeam,
        int $attendanceSession,
        int $attendanceRecord,
    ): JsonResponse {
        $session = AttendanceSession::query()
            ->where('team_id', $currentTeam->id)
            ->findOrFail($attendanceSession);
        Gate::authorize('update', $session);

        $record = $session->records()->findOrFail($attendanceRecord);
        $validated = $request->validate([
            'status' => ['required', 'in:hadir,izin,alpa'],
            'reason' => ['required', 'string', 'min:5', 'max:500'],
        ]);

        DB::transaction(function () use ($record, $validated, $request, $session): void {
            $record = AttendanceRecord::query()->lockForUpdate()->findOrFail($record->id);
            $beforeStatus = $record->status;
            $checkedInAt = $validated['status'] === 'hadir' ? now() : null;
            $lateMinutes = $checkedInAt !== null && $checkedInAt->greaterThan($session->starts_at)
                ? (int) floor($session->starts_at->diffInSeconds($checkedInAt) / 60)
                : 0;

            $record->update([
                'status' => $validated['status'],
                'checked_in_at' => $checkedInAt,
                'late_minutes' => $lateMinutes,
                'source' => 'manual',
                'recorded_by' => $request->user()->id,
                'correction_reason' => trim($validated['reason']),
            ]);

            if ($beforeStatus !== $validated['status']) {
                AttendanceRecordEdit::query()->create([
                    'attendance_record_id' => $record->id,
                    'changed_by' => $request->user()->id,
                    'before_status' => $beforeStatus,
                    'after_status' => $validated['status'],
                    'reason' => trim($validated['reason']),
                ]);
            }
        });

        return response()->json(['message' => 'Catatan presensi diperbarui.']);
    }
}
