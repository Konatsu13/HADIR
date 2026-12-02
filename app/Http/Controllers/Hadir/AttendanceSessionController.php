<?php

namespace App\Http\Controllers\Hadir;

use App\Enums\SchoolRole;
use App\Http\Controllers\Controller;
use App\Models\AttendanceRecord;
use App\Models\AttendanceRecordEdit;
use App\Models\AttendanceSession;
use App\Models\Membership;
use App\Models\SchoolClass;
use App\Models\Team;
use App\Services\Hadir\WebPushNotificationService;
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
use Illuminate\Validation\ValidationException;

class AttendanceSessionController extends Controller
{
    public function show(Request $request, Team $currentTeam, int $attendanceSession): JsonResponse
    {
        $session = AttendanceSession::query()
            ->where('team_id', $currentTeam->id)
            ->with(['schoolClass:id,name', 'records.student:id,student_number,name'])
            ->findOrFail($attendanceSession);
        Gate::authorize('view', $session);

        return response()->json(['data' => $session]);
    }

    public function store(Request $request, Team $currentTeam): JsonResponse
    {
        $validated = $request->validate([
            'school_class_id' => ['required', 'integer', 'exists:school_classes,id'],
            'starts_at' => ['required', 'date', 'before_or_equal:now'],
            'ends_at' => ['required', 'date', 'after:starts_at', 'after:now'],
        ]);
        $schoolClass = SchoolClass::query()
            ->where('team_id', $currentTeam->id)
            ->findOrFail($validated['school_class_id']);
        Gate::authorize('create', [AttendanceSession::class, $schoolClass]);

        $startsAt = CarbonImmutable::parse($validated['starts_at'], config('app.timezone'));
        $endsAt = CarbonImmutable::parse($validated['ends_at'], config('app.timezone'));
        $activeStudents = $schoolClass->students()->where('is_active', true)->get();

        if ($activeStudents->isEmpty()) {
            throw ValidationException::withMessages([
                'school_class_id' => 'Kelas belum memiliki siswa aktif.',
            ]);
        }

        $session = DB::transaction(function () use ($schoolClass, $currentTeam, $request, $startsAt, $endsAt, $activeStudents): AttendanceSession {
            SchoolClass::query()->whereKey($schoolClass->id)->lockForUpdate()->firstOrFail();

            $overlaps = AttendanceSession::query()
                ->where('school_class_id', $schoolClass->id)
                ->where('status', 'open')
                ->where('starts_at', '<', $endsAt)
                ->where('ends_at', '>', $startsAt)
                ->exists();

            if ($overlaps) {
                throw ValidationException::withMessages([
                    'school_class_id' => 'Waktu sesi bertabrakan dengan sesi aktif lainnya.',
                ]);
            }

            $session = AttendanceSession::query()->create([
                'team_id' => $currentTeam->id,
                'school_class_id' => $schoolClass->id,
                'created_by' => $request->user()->id,
                'starts_at' => $startsAt,
                'ends_at' => $endsAt,
                'status' => 'open',
            ]);

            $session->records()->createMany($activeStudents->map(fn ($student) => [
                'student_id' => $student->id,
                'status' => 'alpa',
                'source' => 'manual',
            ])->all());

            return $session;
        });

        return response()->json(['data' => $session->load('schoolClass:id,name')], 201);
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
        WebPushNotificationService $notifications,
    ): JsonResponse {
        $session = AttendanceSession::query()
            ->where('team_id', $currentTeam->id)
            ->findOrFail($attendanceSession);
        Gate::authorize('update', $session);
        $session->update(['status' => 'closed', 'qr_token_hash' => null, 'qr_expires_at' => null]);

        Membership::query()
            ->with('user')
            ->where('team_id', $currentTeam->id)
            ->whereIn('school_role', [SchoolRole::Admin->value, SchoolRole::Teacher->value])
            ->get()
            ->each(fn (Membership $membership) => $notifications->sendToUser($membership->user, [
                'title' => 'Rekap kehadiran siap',
                'body' => 'Sesi presensi telah ditutup. Rekap kelas sudah bisa dilihat di HADIR.',
                'url' => route('hadir.workspace', ['current_team' => $currentTeam->slug]),
            ]));

        return response()->json(['message' => 'Sesi presensi ditutup.']);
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
                'correction_reason' => $validated['reason'],
            ]);

            if ($beforeStatus !== $validated['status']) {
                AttendanceRecordEdit::query()->create([
                    'attendance_record_id' => $record->id,
                    'changed_by' => $request->user()->id,
                    'before_status' => $beforeStatus,
                    'after_status' => $validated['status'],
                    'reason' => $validated['reason'],
                ]);
            }
        });

        return response()->json(['message' => 'Catatan presensi diperbarui.']);
    }
}
