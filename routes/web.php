<?php

use App\Http\Controllers\Auth\InitialPasswordController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\Hadir\AttendanceReportController;
use App\Http\Controllers\Hadir\AttendanceScanController;
use App\Http\Controllers\Hadir\AttendanceSessionController;
use App\Http\Controllers\Hadir\PushSubscriptionController;
use App\Http\Controllers\Hadir\SchoolClassController;
use App\Http\Controllers\Hadir\StudentController;
use App\Http\Controllers\Hadir\StudentHomeController;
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

        Route::post('hadir/api/sessions', [AttendanceSessionController::class, 'store'])->name('hadir.api.sessions.store');
        Route::get('hadir/api/sessions/{attendanceSession}', [AttendanceSessionController::class, 'show'])->name('hadir.api.sessions.show');
        Route::post('hadir/api/sessions/{attendanceSession}/qr', [AttendanceSessionController::class, 'generateQr'])->name('hadir.api.sessions.qr');
        Route::post('hadir/api/sessions/{attendanceSession}/close', [AttendanceSessionController::class, 'close'])->name('hadir.api.sessions.close');
        Route::patch('hadir/api/sessions/{attendanceSession}/records/{attendanceRecord}', [AttendanceSessionController::class, 'updateRecord'])->name('hadir.api.sessions.records.update');

        Route::get('hadir/api/reports/attendance', [AttendanceReportController::class, 'index'])->name('hadir.api.reports.attendance');
        Route::post('hadir/api/reports/attendance/ai', [AttendanceReportController::class, 'ai'])->middleware('throttle:hadir-ai')->name('hadir.api.reports.attendance.ai');
        Route::post('hadir/api/attendance/scan', [AttendanceScanController::class, 'store'])->middleware('throttle:12,1')->name('hadir.api.attendance.scan');
    });

Route::middleware(['auth'])->group(function () {
    Route::get('password/first-login', [InitialPasswordController::class, 'edit'])->name('password.first-login.edit');
    Route::put('password/first-login', [InitialPasswordController::class, 'update'])->name('password.first-login.update');
    Route::get('hadir/student', StudentHomeController::class)->name('hadir.student.home');

    Route::post('invitations/{invitation}/accept', [TeamInvitationController::class, 'accept'])->name('invitations.accept');
    Route::delete('invitations/{invitation}', [TeamInvitationController::class, 'decline'])->name('invitations.decline');
});

require __DIR__.'/settings.php';
