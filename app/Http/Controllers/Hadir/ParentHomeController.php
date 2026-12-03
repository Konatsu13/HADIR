<?php

namespace App\Http\Controllers\Hadir;

use App\Enums\SchoolRole;
use App\Http\Controllers\Controller;
use App\Models\ParentStudent;
use App\Models\Student;
use App\Models\User;
use App\Services\Hadir\PortalStudentDataService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ParentHomeController extends Controller
{
    public function __invoke(Request $request, PortalStudentDataService $portalData): Response
    {
        $user = $request->user();

        abort_unless($user instanceof User && $user->resolveSchoolRole() === SchoolRole::Parent, 403);

        $team = $user->resolveSchoolTeam();
        abort_if($team === null, 403);

        $links = ParentStudent::query()
            ->with(['student' => fn ($q) => $q->with('schoolClass:id,name,grade')])
            ->where('team_id', $team->id)
            ->where('parent_user_id', $user->id)
            ->where('is_active', true)
            ->whereHas('student', fn ($q) => $q->where('is_active', true))
            ->orderByDesc('is_primary')
            ->orderBy('id')
            ->get();

        $children = $links
            ->pluck('student')
            ->filter(fn ($student) => $student instanceof Student)
            ->values();

        $requestedStudentId = $request->query('student_id');
        $selectedStudent = null;

        if ($requestedStudentId !== null && $requestedStudentId !== '') {
            $selectedStudent = $children->firstWhere('id', (int) $requestedStudentId);
            abort_if($selectedStudent === null, 403, 'Anda tidak memiliki akses ke data siswa tersebut.');
        } else {
            $selectedStudent = $children->first();
        }

        $selectedData = $selectedStudent instanceof Student
            ? $portalData->buildForStudent($team, $selectedStudent)
            : [
                'activePeriod' => ['academic_year' => null, 'semester' => null],
                'schedules' => [],
                'attendanceHistory' => [],
                'summary' => [
                    'hadir' => 0,
                    'izin' => 0,
                    'alpa' => 0,
                    'terlambat' => 0,
                    'catatan' => 0,
                    'persentase_hadir' => 0.0,
                    'predikat' => 'Belum ada catatan',
                ],
                'appeals' => [],
            ];

        $notifications = $portalData->notificationsForUser($team, $user);

        return Inertia::render('hadir/parent-home', [
            'team' => [
                'id' => $team->id,
                'name' => $team->name,
                'slug' => $team->slug,
            ],
            'parent' => [
                'name' => $user->name,
                'email' => $user->email,
            ],
            'children' => $children->map(fn (Student $child) => [
                'id' => $child->id,
                'name' => $child->name,
                'studentNumber' => $child->student_number,
                'className' => $child->schoolClass?->name,
                'grade' => $child->schoolClass?->grade,
            ])->values(),
            'selectedChildId' => $selectedStudent?->id,
            'activePeriod' => $selectedData['activePeriod'],
            'schedules' => $selectedData['schedules'],
            'attendanceHistory' => $selectedData['attendanceHistory'],
            'summary' => $selectedData['summary'],
            'appeals' => $selectedData['appeals'],
            'notifications' => $notifications['items'],
            'unreadNotificationsCount' => $notifications['unreadCount'],
            'status' => $request->session()->get('status'),
        ]);
    }
}
