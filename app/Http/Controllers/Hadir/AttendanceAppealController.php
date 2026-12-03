<?php

namespace App\Http\Controllers\Hadir;

use App\Enums\SchoolRole;
use App\Http\Controllers\Controller;
use App\Models\AttendanceAppeal;
use App\Models\AttendanceRecord;
use App\Models\AttendanceRecordEdit;
use App\Models\Membership;
use App\Models\ParentStudent;
use App\Models\Student;
use App\Models\Team;
use App\Models\User;
use App\Services\Hadir\HadirNotificationService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AttendanceAppealController extends Controller
{
    public function index(Request $request, Team $currentTeam): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $role = $user->resolveSchoolRole($currentTeam);
        abort_if($role === null, 403);

        $query = AttendanceAppeal::query()
            ->where('team_id', $currentTeam->id)
            ->with([
                'student:id,student_number,name,school_class_id',
                'student.schoolClass:id,name',
                'attendanceRecord:id,attendance_session_id,status,late_minutes,checked_in_at',
                'attendanceRecord.attendanceSession:id,school_class_id,starts_at,session_type,subject_id',
                'attendanceRecord.attendanceSession.subject:id,code,name',
                'submitter:id,name',
                'reviewer:id,name',
            ])
            ->when($request->filled('status'), fn (Builder $q) => $q->where('status', $request->string('status')->toString()))
            ->latest();

        if ($role === SchoolRole::Teacher) {
            $query->whereHas('student.schoolClass.teachers', fn (Builder $teachers) => $teachers->whereKey($user->id));
        } elseif ($role === SchoolRole::Student) {
            $studentId = $user->student()->where('team_id', $currentTeam->id)->value('id');
            if ($studentId === null) {
                return response()->json(['data' => []]);
            }
            $query->where('student_id', $studentId);
        } elseif ($role === SchoolRole::Parent) {
            $childIds = $this->linkedStudentIds($currentTeam, $user);
            if ($childIds === []) {
                return response()->json(['data' => []]);
            }
            $query->whereIn('student_id', $childIds);
        }

        return response()->json(['data' => $query->limit(100)->get()]);
    }

    public function store(
        Request $request,
        Team $currentTeam,
        HadirNotificationService $notifications,
    ): JsonResponse {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $role = $user->resolveSchoolRole($currentTeam);
        abort_unless(in_array($role, [SchoolRole::Student, SchoolRole::Parent], true), 403);

        $validated = $request->validate([
            'attendance_record_id' => [
                'required',
                'integer',
                Rule::exists('attendance_records', 'id'),
            ],
            'requested_status' => ['required', 'string', 'in:hadir,izin'],
            'reason' => ['required', 'string', 'min:10', 'max:1000'],
        ]);

        $record = AttendanceRecord::query()
            ->with(['attendanceSession.schoolClass.teachers', 'student.schoolClass'])
            ->findOrFail($validated['attendance_record_id']);

        abort_unless($record->attendanceSession->team_id === $currentTeam->id, 404);

        $student = $record->student;
        $this->authorizeStudentOrLinkedParent($currentTeam, $user, $role, $student);

        $appeal = DB::transaction(function () use ($currentTeam, $record, $student, $user, $validated): AttendanceAppeal {
            AttendanceRecord::query()->whereKey($record->id)->lockForUpdate()->firstOrFail();

            $hasPending = AttendanceAppeal::query()
                ->where('attendance_record_id', $record->id)
                ->where('status', 'pending')
                ->exists();

            if ($hasPending) {
                abort(409, 'Pengajuan banding yang masih menunggu keputusan sudah ada untuk catatan presensi ini.');
            }

            return AttendanceAppeal::query()->create([
                'team_id' => $currentTeam->id,
                'attendance_record_id' => $record->id,
                'student_id' => $student->id,
                'submitted_by' => $user->id,
                'requested_status' => $validated['requested_status'],
                'reason' => trim($validated['reason']),
                'status' => 'pending',
            ]);
        });

        $teachers = $record->attendanceSession->schoolClass?->teachers ?? collect();
        $admins = Membership::query()
            ->with('user')
            ->where('team_id', $currentTeam->id)
            ->where('school_role', SchoolRole::Admin->value)
            ->where('is_active', true)
            ->get()
            ->pluck('user')
            ->filter();

        $recipients = $teachers->merge($admins)->unique('id');
        foreach ($recipients as $recipient) {
            if ($recipient instanceof User) {
                $notifications->notifyUser(
                    $currentTeam,
                    $recipient,
                    'appeal_submitted',
                    'Pengajuan banding absensi baru',
                    "{$student->name} mengajukan banding status ke {$validated['requested_status']}.",
                    route('hadir.workspace', ['current_team' => $currentTeam->slug]),
                    ['appeal_id' => $appeal->id, 'student_id' => $student->id],
                );
            }
        }

        return response()->json([
            'data' => $appeal->load([
                'student:id,student_number,name',
                'attendanceRecord:id,attendance_session_id,status',
            ]),
            'message' => 'Pengajuan banding absensi berhasil dikirim.',
        ], 201);
    }

    public function update(Request $request, Team $currentTeam, int $attendanceAppeal): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $appeal = AttendanceAppeal::query()
            ->where('team_id', $currentTeam->id)
            ->findOrFail($attendanceAppeal);

        abort_unless($appeal->submitted_by === $user->id, 403);
        abort_if($appeal->status !== 'pending', 409, 'Pengajuan yang sudah diputuskan tidak dapat diubah.');

        $validated = $request->validate([
            'requested_status' => ['sometimes', 'required', 'string', 'in:hadir,izin'],
            'reason' => ['sometimes', 'required', 'string', 'min:10', 'max:1000'],
        ]);

        $appeal->update([
            'requested_status' => $validated['requested_status'] ?? $appeal->requested_status,
            'reason' => isset($validated['reason']) ? trim($validated['reason']) : $appeal->reason,
        ]);

        return response()->json([
            'data' => $appeal->fresh(),
            'message' => 'Pengajuan banding berhasil diperbarui.',
        ]);
    }

    public function review(
        Request $request,
        Team $currentTeam,
        int $attendanceAppeal,
        HadirNotificationService $notifications,
    ): JsonResponse {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $role = $user->schoolRole($currentTeam);
        abort_unless(in_array($role, [SchoolRole::Admin, SchoolRole::Teacher], true), 403);

        $appeal = AttendanceAppeal::query()
            ->where('team_id', $currentTeam->id)
            ->with(['student.user', 'student.schoolClass.teachers', 'attendanceRecord.attendanceSession'])
            ->findOrFail($attendanceAppeal);

        if ($role === SchoolRole::Teacher) {
            $teachesClass = $appeal->student->schoolClass?->teachers()->whereKey($user->id)->exists() ?? false;
            abort_unless($teachesClass, 403);
        }

        $validated = $request->validate([
            'decision' => ['required', 'string', 'in:approved,rejected'],
            'review_note' => ['required', 'string', 'min:5', 'max:1000'],
        ]);

        $reviewed = DB::transaction(function () use ($appeal, $validated, $user): AttendanceAppeal {
            $lockedAppeal = AttendanceAppeal::query()->lockForUpdate()->findOrFail($appeal->id);
            abort_if($lockedAppeal->status !== 'pending', 409, 'Pengajuan banding ini sudah diproses sebelumnya.');

            $lockedAppeal->update([
                'status' => $validated['decision'],
                'reviewed_by' => $user->id,
                'review_note' => trim($validated['review_note']),
                'reviewed_at' => now(),
            ]);

            if ($validated['decision'] === 'approved') {
                $record = AttendanceRecord::query()->lockForUpdate()->findOrFail($lockedAppeal->attendance_record_id);
                $beforeStatus = $record->status;

                $record->update([
                    'status' => $lockedAppeal->requested_status,
                    'source' => 'appeal',
                    'recorded_by' => $user->id,
                    'correction_reason' => 'Banding disetujui: '.trim($validated['review_note']),
                ]);

                if ($beforeStatus !== $lockedAppeal->requested_status) {
                    AttendanceRecordEdit::query()->create([
                        'attendance_record_id' => $record->id,
                        'changed_by' => $user->id,
                        'before_status' => $beforeStatus,
                        'after_status' => $lockedAppeal->requested_status,
                        'reason' => 'Banding disetujui: '.trim($validated['review_note']),
                    ]);
                }
            }

            return $lockedAppeal->fresh()->load([
                'student:id,student_number,name',
                'reviewer:id,name',
                'attendanceRecord:id,status',
            ]);
        });

        $decisionLabel = $validated['decision'] === 'approved' ? 'disetujui' : 'ditolak';
        $notifications->notifyStudentAndParents(
            $currentTeam,
            $appeal->student,
            'appeal_reviewed',
            "Banding absensi {$decisionLabel}",
            "Pengajuan banding absensi untuk {$appeal->student->name} telah {$decisionLabel}. Catatan: {$validated['review_note']}",
            "Pengajuan banding absensi Anda telah {$decisionLabel}. Catatan: {$validated['review_note']}",
            route('hadir.student.home'),
            route('hadir.parent.home', ['student_id' => $appeal->student_id]),
            ['appeal_id' => $appeal->id, 'decision' => $validated['decision']],
        );

        return response()->json([
            'data' => $reviewed,
            'message' => "Pengajuan banding {$decisionLabel}.",
        ]);
    }

    /**
     * @return list<int>
     */
    private function linkedStudentIds(Team $team, User $parent): array
    {
        return ParentStudent::query()
            ->where('team_id', $team->id)
            ->where('parent_user_id', $parent->id)
            ->where('is_active', true)
            ->pluck('student_id')
            ->map(fn ($id) => (int) $id)
            ->all();
    }

    private function authorizeStudentOrLinkedParent(Team $team, User $user, SchoolRole $role, Student $student): void
    {
        if ($role === SchoolRole::Student) {
            abort_unless($student->user_id === $user->id && $student->is_active, 403);

            return;
        }

        $hasLink = ParentStudent::query()
            ->where('team_id', $team->id)
            ->where('parent_user_id', $user->id)
            ->where('student_id', $student->id)
            ->where('is_active', true)
            ->exists();

        abort_unless($hasLink, 403);
    }
}
