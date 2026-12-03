<?php

namespace App\Http\Controllers\Hadir;

use App\Enums\SchoolRole;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\Hadir\PortalStudentDataService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class StudentHomeController extends Controller
{
    public function __invoke(Request $request, PortalStudentDataService $portalData): Response
    {
        $user = $request->user();

        abort_unless($user instanceof User && $user->resolveSchoolRole() === SchoolRole::Student, 403);

        $student = $user->student()->with(['schoolClass:id,name,grade', 'team:id,name,slug'])->firstOrFail();

        abort_unless($student->is_active && $student->team !== null, 403);

        $team = $student->team;
        $data = $portalData->buildForStudent($team, $student);
        $notifications = $portalData->notificationsForUser($team, $user);

        return Inertia::render('hadir/student-home', [
            'team' => [
                'id' => $team->id,
                'name' => $team->name,
                'slug' => $team->slug,
            ],
            'student' => [
                'id' => $student->id,
                'name' => $student->name,
                'studentNumber' => $student->student_number,
                'className' => $student->schoolClass?->name,
                'grade' => $student->schoolClass?->grade,
            ],
            'activePeriod' => $data['activePeriod'],
            'schedules' => $data['schedules'],
            'attendanceHistory' => $data['attendanceHistory'],
            'summary' => $data['summary'],
            'appeals' => $data['appeals'],
            'notifications' => $notifications['items'],
            'unreadNotificationsCount' => $notifications['unreadCount'],
            'status' => $request->session()->get('status'),
        ]);
    }
}
