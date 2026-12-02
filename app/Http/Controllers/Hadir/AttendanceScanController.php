<?php

namespace App\Http\Controllers\Hadir;

use App\Enums\SchoolRole;
use App\Http\Controllers\Controller;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\Student;
use App\Models\Team;
use App\Services\Hadir\WebPushNotificationService;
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

    public function store(Request $request, Team $currentTeam, WebPushNotificationService $notifications): JsonResponse
    {
        abort_unless($request->user()->schoolRole($currentTeam) === SchoolRole::Student, 403);

        $validated = $request->validate([
            'token' => ['required', 'string', 'size:64', 'regex:/^[A-Za-z0-9]+$/'],
        ]);
        $studentProfile = Student::query()
            ->where('team_id', $currentTeam->id)
            ->where('user_id', $request->user()->id)
            ->where('is_active', true)
            ->firstOrFail();

        DB::transaction(function () use ($currentTeam, $studentProfile, $validated, $request): void {
            $session = AttendanceSession::query()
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

            $record = AttendanceRecord::query()
                ->where('attendance_session_id', $session->id)
                ->where('student_id', $studentProfile->id)
                ->lockForUpdate()
                ->firstOrFail();

            abort_if($record->checked_in_at !== null, 409, 'Presensi untuk sesi ini sudah tercatat.');

            $checkedInAt = now();
            $lateMinutes = $checkedInAt->greaterThan($session->starts_at)
                ? (int) floor($session->starts_at->diffInSeconds($checkedInAt) / 60)
                : 0;

            $record->update([
                'status' => 'hadir',
                'checked_in_at' => $checkedInAt,
                'late_minutes' => $lateMinutes,
                'source' => 'qr',
                'recorded_by' => $request->user()->id,
            ]);
        });

        $notifications->sendToUser($request->user(), [
            'title' => 'Kehadiran tercatat',
            'body' => 'Pemindaian QR selesai. Status kehadiran Anda sudah diperbarui.',
            'url' => route('hadir.scan.show', ['current_team' => $currentTeam->slug]),
        ]);

        return response()->json(['message' => 'Presensi berhasil tercatat.']);
    }
}
