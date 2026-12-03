<?php

use App\Http\Controllers\Auth\InitialPasswordController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\Hadir\AcademicYearController;
use App\Http\Controllers\Hadir\AiAssistantController;
use App\Http\Controllers\Hadir\AttendanceAppealController;
use App\Http\Controllers\Hadir\AttendanceReportController;
use App\Http\Controllers\Hadir\AttendanceScanController;
use App\Http\Controllers\Hadir\AttendanceSessionController;
use App\Http\Controllers\Hadir\HadirNotificationController;
use App\Http\Controllers\Hadir\ParentHomeController;
use App\Http\Controllers\Hadir\ParentStudentController;
use App\Http\Controllers\Hadir\PushSubscriptionController;
use App\Http\Controllers\Hadir\ScheduleController;
use App\Http\Controllers\Hadir\SchoolClassController;
use App\Http\Controllers\Hadir\SemesterController;
use App\Http\Controllers\Hadir\StudentController;
use App\Http\Controllers\Hadir\StudentHomeController;
use App\Http\Controllers\Hadir\StudentImportController;
use App\Http\Controllers\Hadir\SubjectController;
use App\Http\Controllers\Hadir\UserController;
use App\Http\Controllers\Hadir\WorkspaceController;
use App\Http\Controllers\Teams\TeamInvitationController;
use App\Http\Middleware\EnsureTeamMembership;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'hadir/demo')->name('home');
Route::inertia('/hadir', 'hadir/demo')->name('hadir.demo');

Route::prefix('{current_team}')
    ->middleware(['auth', 'verified', EnsureTeamMembership::class])
    ->group(function () {
        Route::get('dashboard', DashboardController::class)->name('dashboard');
        Route::get('hadir', WorkspaceController::class)->name('hadir.workspace');
        Route::get('hadir/scan', [AttendanceScanController::class, 'show'])->name('hadir.scan.show');
        Route::get('hadir/api/push/public-key', [PushSubscriptionController::class, 'publicKey'])->name('hadir.api.push.public-key');
        Route::post('hadir/api/push/subscriptions', [PushSubscriptionController::class, 'store'])->name('hadir.api.push.store');
        Route::delete('hadir/api/push/subscriptions', [PushSubscriptionController::class, 'destroy'])->name('hadir.api.push.destroy');

        Route::get('hadir/api/users', [UserController::class, 'index'])->name('hadir.api.users.index');
        Route::post('hadir/api/users', [UserController::class, 'store'])->name('hadir.api.users.store');
        Route::patch('hadir/api/users/{user}', [UserController::class, 'update'])->name('hadir.api.users.update');
        Route::delete('hadir/api/users/{user}', [UserController::class, 'destroy'])->name('hadir.api.users.destroy');

        Route::get('hadir/api/academic-years', [AcademicYearController::class, 'index'])->name('hadir.api.academic-years.index');
        Route::post('hadir/api/academic-years', [AcademicYearController::class, 'store'])->name('hadir.api.academic-years.store');
        Route::patch('hadir/api/academic-years/{academicYear}', [AcademicYearController::class, 'update'])->name('hadir.api.academic-years.update');
        Route::post('hadir/api/academic-years/{academicYear}/activate', [AcademicYearController::class, 'activate'])->name('hadir.api.academic-years.activate');
        Route::post('hadir/api/academic-years/{academicYear}/deactivate', [AcademicYearController::class, 'deactivate'])->name('hadir.api.academic-years.deactivate');
        Route::delete('hadir/api/academic-years/{academicYear}', [AcademicYearController::class, 'destroy'])->name('hadir.api.academic-years.destroy');

        Route::get('hadir/api/semesters', [SemesterController::class, 'index'])->name('hadir.api.semesters.index');
        Route::post('hadir/api/semesters', [SemesterController::class, 'store'])->name('hadir.api.semesters.store');
        Route::patch('hadir/api/semesters/{semester}', [SemesterController::class, 'update'])->name('hadir.api.semesters.update');
        Route::post('hadir/api/semesters/{semester}/activate', [SemesterController::class, 'activate'])->name('hadir.api.semesters.activate');
        Route::delete('hadir/api/semesters/{semester}', [SemesterController::class, 'destroy'])->name('hadir.api.semesters.destroy');

        Route::get('hadir/api/subjects', [SubjectController::class, 'index'])->name('hadir.api.subjects.index');
        Route::post('hadir/api/subjects', [SubjectController::class, 'store'])->name('hadir.api.subjects.store');
        Route::get('hadir/api/subjects/{subject}', [SubjectController::class, 'show'])->name('hadir.api.subjects.show');
        Route::patch('hadir/api/subjects/{subject}', [SubjectController::class, 'update'])->name('hadir.api.subjects.update');
        Route::delete('hadir/api/subjects/{subject}', [SubjectController::class, 'destroy'])->name('hadir.api.subjects.destroy');

        Route::get('hadir/api/schedules', [ScheduleController::class, 'index'])->name('hadir.api.schedules.index');
        Route::post('hadir/api/schedules', [ScheduleController::class, 'store'])->name('hadir.api.schedules.store');
        Route::patch('hadir/api/schedules/{schedule}', [ScheduleController::class, 'update'])->name('hadir.api.schedules.update');
        Route::delete('hadir/api/schedules/{schedule}', [ScheduleController::class, 'destroy'])->name('hadir.api.schedules.destroy');

        Route::get('hadir/api/parents', [ParentStudentController::class, 'index'])->name('hadir.api.parents.index');
        Route::post('hadir/api/parents', [ParentStudentController::class, 'storeParent'])->name('hadir.api.parents.store');
        Route::post('hadir/api/parent-links', [ParentStudentController::class, 'linkStudent'])->name('hadir.api.parent-links.store');
        Route::patch('hadir/api/parent-links/{parentStudent}', [ParentStudentController::class, 'updateLink'])->name('hadir.api.parent-links.update');
        Route::delete('hadir/api/parent-links/{parentStudent}', [ParentStudentController::class, 'destroyLink'])->name('hadir.api.parent-links.destroy');

        Route::get('hadir/api/classes', [SchoolClassController::class, 'index'])->name('hadir.api.classes.index');
        Route::post('hadir/api/classes', [SchoolClassController::class, 'store'])->name('hadir.api.classes.store');
        Route::get('hadir/api/classes/{schoolClass}', [SchoolClassController::class, 'show'])->name('hadir.api.classes.show');
        Route::patch('hadir/api/classes/{schoolClass}', [SchoolClassController::class, 'update'])->name('hadir.api.classes.update');
        Route::delete('hadir/api/classes/{schoolClass}', [SchoolClassController::class, 'destroy'])->name('hadir.api.classes.destroy');

        Route::get('hadir/api/students', [StudentController::class, 'index'])->name('hadir.api.students.index');
        Route::post('hadir/api/students', [StudentController::class, 'store'])->name('hadir.api.students.store');
        Route::get('hadir/api/students/{student}', [StudentController::class, 'show'])->name('hadir.api.students.show');
        Route::patch('hadir/api/students/{student}', [StudentController::class, 'update'])->name('hadir.api.students.update');
        Route::delete('hadir/api/students/{student}', [StudentController::class, 'destroy'])->name('hadir.api.students.destroy');

        Route::get('hadir/api/student-imports', [StudentImportController::class, 'index'])->name('hadir.api.student-imports.index');
        Route::get('hadir/api/student-imports/template/{format}', [StudentImportController::class, 'template'])->name('hadir.api.student-imports.template');
        Route::post('hadir/api/student-imports/preview', [StudentImportController::class, 'preview'])->name('hadir.api.student-imports.preview');
        Route::post('hadir/api/student-imports/{studentImportBatch}/confirm', [StudentImportController::class, 'confirm'])->name('hadir.api.student-imports.confirm');
        Route::get('hadir/api/student-imports/{studentImportBatch}/errors', [StudentImportController::class, 'errors'])->name('hadir.api.student-imports.errors');

        Route::post('hadir/api/sessions', [AttendanceSessionController::class, 'store'])->name('hadir.api.sessions.store');
        Route::get('hadir/api/sessions/{attendanceSession}', [AttendanceSessionController::class, 'show'])->name('hadir.api.sessions.show');
        Route::post('hadir/api/sessions/{attendanceSession}/qr', [AttendanceSessionController::class, 'generateQr'])->name('hadir.api.sessions.qr');
        Route::post('hadir/api/sessions/{attendanceSession}/close', [AttendanceSessionController::class, 'close'])->name('hadir.api.sessions.close');
        Route::post('hadir/api/sessions/{attendanceSession}/records', [AttendanceSessionController::class, 'upsertStudentRecord'])->name('hadir.api.sessions.records.upsert');
        Route::patch('hadir/api/sessions/{attendanceSession}/records/{attendanceRecord}', [AttendanceSessionController::class, 'updateRecord'])->name('hadir.api.sessions.records.update');

        Route::get('hadir/api/appeals', [AttendanceAppealController::class, 'index'])->name('hadir.api.appeals.index');
        Route::post('hadir/api/appeals', [AttendanceAppealController::class, 'store'])->name('hadir.api.appeals.store');
        Route::patch('hadir/api/appeals/{attendanceAppeal}', [AttendanceAppealController::class, 'update'])->name('hadir.api.appeals.update');
        Route::post('hadir/api/appeals/{attendanceAppeal}/review', [AttendanceAppealController::class, 'review'])->name('hadir.api.appeals.review');

        Route::get('hadir/api/notifications', [HadirNotificationController::class, 'index'])->name('hadir.api.notifications.index');
        Route::post('hadir/api/notifications/read-all', [HadirNotificationController::class, 'markAllRead'])->name('hadir.api.notifications.read-all');
        Route::post('hadir/api/notifications/{hadirNotification}/read', [HadirNotificationController::class, 'markRead'])->name('hadir.api.notifications.read');

        Route::get('hadir/api/reports/attendance', [AttendanceReportController::class, 'index'])->name('hadir.api.reports.attendance');
        Route::get('hadir/api/reports/attendance/export', [AttendanceReportController::class, 'export'])->name('hadir.api.reports.attendance.export');
        Route::post('hadir/api/reports/attendance/ai', [AttendanceReportController::class, 'ai'])->middleware('throttle:hadir-ai')->name('hadir.api.reports.attendance.ai');

        Route::get('hadir/api/ai/status', [AiAssistantController::class, 'status'])->name('hadir.api.ai.status');
        Route::get('hadir/api/ai/history', [AiAssistantController::class, 'history'])->name('hadir.api.ai.history');
        Route::post('hadir/api/ai/query', [AiAssistantController::class, 'query'])->middleware('throttle:hadir-ai')->name('hadir.api.ai.query');

        Route::post('hadir/api/attendance/scan', [AttendanceScanController::class, 'store'])->middleware('throttle:12,1')->name('hadir.api.attendance.scan');
    });

Route::middleware(['auth'])->group(function () {
    Route::get('password/first-login', [InitialPasswordController::class, 'edit'])->name('password.first-login.edit');
    Route::put('password/first-login', [InitialPasswordController::class, 'update'])->name('password.first-login.update');
    Route::get('hadir/student', StudentHomeController::class)->name('hadir.student.home');
    Route::get('hadir/parent', ParentHomeController::class)->name('hadir.parent.home');

    Route::post('invitations/{invitation}/accept', [TeamInvitationController::class, 'accept'])->name('invitations.accept');
    Route::delete('invitations/{invitation}', [TeamInvitationController::class, 'decline'])->name('invitations.decline');
});

require __DIR__.'/settings.php';
