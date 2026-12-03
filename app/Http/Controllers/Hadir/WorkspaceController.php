<?php

namespace App\Http\Controllers\Hadir;

use App\Enums\SchoolRole;
use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\AttendanceAppeal;
use App\Models\AttendanceSession;
use App\Models\HadirNotification;
use App\Models\Membership;
use App\Models\Schedule;
use App\Models\SchoolClass;
use App\Models\Semester;
use App\Models\Student;
use App\Models\Subject;
use App\Models\Team;
use App\Services\Hadir\AttendanceSummaryService;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;

class WorkspaceController extends Controller
{
    public function __invoke(
        Request $request,
        Team $currentTeam,
        AttendanceSummaryService $summaries,
    ): Response|SymfonyResponse {
        $role = $request->user()->schoolRole($currentTeam);
        abort_if($role === null || $role === SchoolRole::Parent, 403);

        if ($role === SchoolRole::Student) {
            return Inertia::location(route('hadir.scan.show', ['current_team' => $currentTeam->slug]));
        }

        $classes = SchoolClass::query()
            ->where('team_id', $currentTeam->id)
            ->when($role === SchoolRole::Teacher, fn ($query) => $query->whereHas(
                'teachers',
                fn ($teachers) => $teachers->whereKey($request->user()->id),
            ))
            ->withCount('students')
            ->with(['teachers:id,name', 'homeroomTeacher:id,name'])
            ->orderBy('grade')
            ->orderBy('name')
            ->get();
        $classIds = $classes->modelKeys();
        $students = Student::query()
            ->where('team_id', $currentTeam->id)
            ->whereIn('school_class_id', $classIds)
            ->where('is_active', true)
            ->with('schoolClass:id,name')
            ->orderBy('name')
            ->limit(100)
            ->get(['id', 'student_number', 'name', 'gender', 'school_class_id', 'user_id', 'is_active']);
        $sessions = AttendanceSession::query()
            ->where('team_id', $currentTeam->id)
            ->whereIn('school_class_id', $classIds)
            ->with(['schoolClass:id,name', 'subject:id,code,name'])
            ->withCount([
                'records as hadir_count' => fn ($query) => $query->where('status', 'hadir'),
                'records as izin_count' => fn ($query) => $query->where('status', 'izin'),
                'records as alpa_count' => fn ($query) => $query->where('status', 'alpa'),
            ])
            ->latest('starts_at')
            ->limit(20)
            ->get();
        $to = CarbonImmutable::now(config('app.timezone'))->endOfDay();
        $from = $to->subDays(6)->startOfDay();
        $members = $role === SchoolRole::Admin
            ? Membership::query()
                ->with('user:id,name,email')
                ->where('team_id', $currentTeam->id)
                ->whereNotNull('school_role')
                ->orderBy('id')
                ->get()
                ->map(fn (Membership $membership) => [
                    'id' => $membership->user_id,
                    'name' => $membership->user->name,
                    'email' => $membership->user->email,
                    'school_role' => $membership->school_role->value,
                    'school_role_label' => $membership->school_role->label(),
                    'is_active' => (bool) $membership->is_active,
                ])
                ->values()
            : collect();

        $academicYears = AcademicYear::query()
            ->where('team_id', $currentTeam->id)
            ->with(['semesters' => fn ($q) => $q->orderBy('number')])
            ->orderByDesc('is_active')
            ->orderByDesc('starts_on')
            ->get();

        $semesters = Semester::query()
            ->where('team_id', $currentTeam->id)
            ->with('academicYear:id,name,is_active')
            ->orderByDesc('is_active')
            ->orderBy('number')
            ->get();

        $subjects = Subject::query()
            ->where('team_id', $currentTeam->id)
            ->orderBy('code')
            ->orderBy('name')
            ->get();

        $schedules = Schedule::query()
            ->where('team_id', $currentTeam->id)
            ->when($role === SchoolRole::Teacher, fn ($query) => $query->where('teacher_id', $request->user()->id))
            ->with([
                'academicYear:id,name,is_active',
                'semester:id,name,number,is_active',
                'schoolClass:id,name,grade',
                'subject:id,code,name',
                'teacher:id,name,email',
            ])
            ->orderBy('day_of_week')
            ->orderBy('start_time')
            ->get();

        $appeals = AttendanceAppeal::query()
            ->where('team_id', $currentTeam->id)
            ->when($role === SchoolRole::Teacher, fn ($query) => $query->whereHas(
                'student.schoolClass.teachers',
                fn ($teachers) => $teachers->whereKey($request->user()->id),
            ))
            ->with([
                'student:id,student_number,name,school_class_id',
                'student.schoolClass:id,name',
                'attendanceRecord:id,attendance_session_id,status,late_minutes',
                'attendanceRecord.attendanceSession:id,starts_at,session_type,subject_id',
                'attendanceRecord.attendanceSession.subject:id,code,name',
                'submitter:id,name',
                'reviewer:id,name',
            ])
            ->latest()
            ->limit(50)
            ->get();

        $notifications = HadirNotification::query()
            ->where('team_id', $currentTeam->id)
            ->where('user_id', $request->user()->id)
            ->latest()
            ->limit(25)
            ->get();

        $unreadNotificationsCount = HadirNotification::query()
            ->where('team_id', $currentTeam->id)
            ->where('user_id', $request->user()->id)
            ->whereNull('read_at')
            ->count();

        $teacherCount = Membership::query()
            ->where('team_id', $currentTeam->id)
            ->where('school_role', SchoolRole::Teacher->value)
            ->where('is_active', true)
            ->count();

        $totalActiveStudents = Student::query()
            ->where('team_id', $currentTeam->id)
            ->when($role === SchoolRole::Teacher, fn ($q) => $q->whereIn('school_class_id', $classIds))
            ->where('is_active', true)
            ->count();

        return Inertia::render('hadir/workspace', [
            'team' => ['id' => $currentTeam->id, 'name' => $currentTeam->name, 'slug' => $currentTeam->slug],
            'user' => ['id' => $request->user()->id, 'name' => $request->user()->name, 'role' => $role->value, 'role_label' => $role->label()],
            'classes' => $classes,
            'students' => $students,
            'sessions' => $sessions,
            'members' => $members,
            'academicYears' => $academicYears,
            'semesters' => $semesters,
            'subjects' => $subjects,
            'schedules' => $schedules,
            'appeals' => $appeals,
            'notifications' => $notifications,
            'unreadNotificationsCount' => $unreadNotificationsCount,
            'metrics' => [
                'activeStudents' => $totalActiveStudents,
                'activeTeachers' => $teacherCount,
                'activeClasses' => $classes->where('is_active', true)->count(),
                'pendingAppeals' => $appeals->where('status', 'pending')->count(),
            ],
            'aiConfig' => [
                'defaultProvider' => config('hadir.ai.provider', 'gemini'),
                'providers' => [
                    'groq' => [
                        'configured' => filled(config('services.groq.api_key')),
                        'model' => config('services.groq.model'),
                    ],
                    'gemini' => [
                        'configured' => filled(config('services.gemini.api_key')),
                        'model' => config('services.gemini.model'),
                    ],
                ],
            ],
            'report' => $summaries->summarize(
                $currentTeam,
                $from,
                $to,
                $role === SchoolRole::Teacher ? $request->user() : null,
            ),
        ]);
    }
}
