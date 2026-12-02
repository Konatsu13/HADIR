<?php

namespace App\Http\Controllers\Hadir;

use App\Enums\SchoolRole;
use App\Http\Controllers\Controller;
use App\Models\AttendanceSession;
use App\Models\Membership;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\Team;
use App\Services\Hadir\AttendanceSummaryService;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class WorkspaceController extends Controller
{
    public function __invoke(
        Request $request,
        Team $currentTeam,
        AttendanceSummaryService $summaries,
    ): Response {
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
            ->where('ends_at', '>', now())
            ->with('schoolClass:id,name')
            ->orderBy('name')
            ->limit(100)
            ->get(['id', 'student_number', 'name', 'school_class_id', 'user_id', 'is_active']);
        $sessions = AttendanceSession::query()
            ->where('team_id', $currentTeam->id)
            ->whereIn('school_class_id', $classIds)
            ->with('schoolClass:id,name')
            ->withCount([
                'records as hadir_count' => fn ($query) => $query->where('status', 'hadir'),
                'records as izin_count' => fn ($query) => $query->where('status', 'izin'),
                'records as alpa_count' => fn ($query) => $query->where('status', 'alpa'),
            ])
            ->latest('starts_at')
            ->limit(12)
            ->get();
        $to = CarbonImmutable::now(config('app.timezone'))->endOfDay();
        $from = $to->subDays(6)->startOfDay();
        $members = $role === SchoolRole::Admin
            ? Membership::query()
                ->with('user:id,name,email')
                ->where('team_id', $currentTeam->id)
                ->whereNotNull('school_role')
                ->get()
                ->map(fn (Membership $membership) => [
                    'id' => $membership->user_id,
                    'name' => $membership->user->name,
                    'email' => $membership->user->email,
                    'school_role' => $membership->school_role->value,
                    'school_role_label' => $membership->school_role->label(),
                ])
                ->values()
            : collect();

        return Inertia::render('hadir/workspace', [
            'team' => ['id' => $currentTeam->id, 'name' => $currentTeam->name, 'slug' => $currentTeam->slug],
            'user' => ['id' => $request->user()->id, 'name' => $request->user()->name, 'role' => $role->value, 'role_label' => $role->label()],
            'classes' => $classes,
            'students' => $students,
            'sessions' => $sessions,
            'members' => $members,
            'report' => $summaries->summarize(
                $currentTeam,
                $from,
                $to,
                $role === SchoolRole::Teacher ? $request->user() : null,
            ),
        ]);
    }
}
