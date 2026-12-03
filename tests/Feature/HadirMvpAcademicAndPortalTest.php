<?php

use App\Enums\SchoolRole;
use App\Enums\TeamRole;
use App\Models\AcademicYear;
use App\Models\AttendanceAppeal;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\HadirNotification;
use App\Models\ParentStudent;
use App\Models\SchoolClass;
use App\Models\Semester;
use App\Models\Student;
use App\Models\Subject;
use App\Models\Team;
use App\Models\User;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

/** @return array{Team, User} */
function createMvpSchool(): array
{
    $admin = User::factory()->create();
    $team = $admin->currentTeam;
    $team->memberships()
        ->where('user_id', $admin->id)
        ->update(['school_role' => SchoolRole::Admin->value, 'is_active' => true]);

    return [$team, $admin];
}

function addMvpMember(Team $team, SchoolRole $role): User
{
    $user = User::factory()->create(['must_change_password' => false]);
    $team->memberships()->create([
        'user_id' => $user->id,
        'role' => TeamRole::Member,
        'school_role' => $role,
        'is_active' => true,
    ]);
    $user->switchTeam($team);

    return $user->fresh();
}

test('admin can manage academic years, semesters, and subjects with single-active and unique-code rules', function () {
    [$team, $admin] = createMvpSchool();
    [$otherTeam] = createMvpSchool();

    $y1 = $this->actingAs($admin)->postJson(route('hadir.api.academic-years.store', ['current_team' => $team->slug]), [
        'name' => '2025/2026',
        'starts_on' => '2025-07-15',
        'ends_on' => '2026-06-20',
        'is_active' => true,
    ])->assertCreated()->json('data');

    $y2 = $this->postJson(route('hadir.api.academic-years.store', ['current_team' => $team->slug]), [
        'name' => '2026/2027',
        'starts_on' => '2026-07-15',
        'ends_on' => '2027-06-20',
        'is_active' => true,
    ])->assertCreated()->json('data');

    expect(AcademicYear::query()->where('team_id', $team->id)->where('is_active', true)->count())->toBe(1)
        ->and(AcademicYear::query()->findOrFail($y1['id'])->is_active)->toBeFalse()
        ->and(AcademicYear::query()->findOrFail($y2['id'])->is_active)->toBeTrue();

    $this->postJson(route('hadir.api.semesters.store', ['current_team' => $team->slug]), [
        'academic_year_id' => $y2['id'],
        'name' => 'Ganjil',
        'number' => 1,
        'starts_on' => '2026-07-15',
        'ends_on' => '2026-12-20',
        'is_active' => true,
    ])->assertCreated();

    expect(Semester::query()->where('team_id', $team->id)->where('is_active', true)->count())->toBe(1);

    // Subject CRUD + unique code per school + soft delete
    $sub = $this->postJson(route('hadir.api.subjects.store', ['current_team' => $team->slug]), [
        'code' => 'MAT-101',
        'name' => 'Matematika Wajib',
    ])->assertCreated()->json('data');

    $this->postJson(route('hadir.api.subjects.store', ['current_team' => $team->slug]), [
        'code' => 'mat-101',
        'name' => 'Duplikat',
    ])->assertUnprocessable();

    $this->patchJson(route('hadir.api.subjects.update', ['current_team' => $team->slug, 'subject' => $sub['id']]), [
        'name' => 'Matematika Lanjut',
    ])->assertOk()->assertJsonPath('data.name', 'Matematika Lanjut');

    // Cross-tenant isolation
    $this->getJson(route('hadir.api.subjects.show', ['current_team' => $otherTeam->slug, 'subject' => $sub['id']]))
        ->assertForbidden(); // Not a member of otherTeam

    $otherAdmin = User::factory()->create();
    $otherTeam2 = $otherAdmin->currentTeam;
    $otherTeam2->memberships()->where('user_id', $otherAdmin->id)->update(['school_role' => SchoolRole::Admin->value, 'is_active' => true]);
    $this->actingAs($otherAdmin)
        ->patchJson(route('hadir.api.subjects.update', ['current_team' => $otherTeam2->slug, 'subject' => $sub['id']]), [
            'name' => 'Pembajakan',
        ])->assertNotFound();

    $this->actingAs($admin)
        ->deleteJson(route('hadir.api.subjects.destroy', ['current_team' => $team->slug, 'subject' => $sub['id']]))
        ->assertOk();

    $this->assertSoftDeleted('subjects', ['id' => $sub['id']]);
});

test('schedules reject time inversions, period mismatches, class conflicts, and teacher conflicts', function () {
    [$team, $admin] = createMvpSchool();
    $teacherA = addMvpMember($team, SchoolRole::Teacher);
    $teacherB = addMvpMember($team, SchoolRole::Teacher);

    $year = AcademicYear::query()->create([
        'team_id' => $team->id,
        'name' => '2026/2027',
        'starts_on' => '2026-07-01',
        'ends_on' => '2027-06-30',
        'is_active' => true,
    ]);
    $semester = Semester::query()->create([
        'team_id' => $team->id,
        'academic_year_id' => $year->id,
        'name' => 'Ganjil',
        'number' => 1,
        'starts_on' => '2026-07-01',
        'ends_on' => '2026-12-31',
        'is_active' => true,
    ]);
    $classA = SchoolClass::query()->create(['team_id' => $team->id, 'name' => '8A', 'grade' => 'Kelas 8']);
    $classB = SchoolClass::query()->create(['team_id' => $team->id, 'name' => '8B', 'grade' => 'Kelas 8']);
    $sub1 = Subject::query()->create(['team_id' => $team->id, 'code' => 'BIN-1', 'name' => 'Bahasa Indonesia']);
    $sub2 = Subject::query()->create(['team_id' => $team->id, 'code' => 'IPA-1', 'name' => 'IPA']);

    // Invalid start >= end
    $this->actingAs($admin)->postJson(route('hadir.api.schedules.store', ['current_team' => $team->slug]), [
        'academic_year_id' => $year->id,
        'semester_id' => $semester->id,
        'school_class_id' => $classA->id,
        'subject_id' => $sub1->id,
        'teacher_id' => $teacherA->id,
        'day_of_week' => 1,
        'start_time' => '09:00',
        'end_time' => '08:00',
    ])->assertUnprocessable();

    // Valid schedule
    $this->postJson(route('hadir.api.schedules.store', ['current_team' => $team->slug]), [
        'academic_year_id' => $year->id,
        'semester_id' => $semester->id,
        'school_class_id' => $classA->id,
        'subject_id' => $sub1->id,
        'teacher_id' => $teacherA->id,
        'day_of_week' => 1,
        'start_time' => '07:30',
        'end_time' => '09:00',
    ])->assertCreated();

    // Class conflict (classA, overlapping 08:00-09:30 with teacherB)
    $this->postJson(route('hadir.api.schedules.store', ['current_team' => $team->slug]), [
        'academic_year_id' => $year->id,
        'semester_id' => $semester->id,
        'school_class_id' => $classA->id,
        'subject_id' => $sub2->id,
        'teacher_id' => $teacherB->id,
        'day_of_week' => 1,
        'start_time' => '08:00',
        'end_time' => '09:30',
    ])->assertUnprocessable()->assertJsonValidationErrors('school_class_id');

    // Teacher conflict (teacherA, overlapping 08:00-09:30 in classB)
    $this->postJson(route('hadir.api.schedules.store', ['current_team' => $team->slug]), [
        'academic_year_id' => $year->id,
        'semester_id' => $semester->id,
        'school_class_id' => $classB->id,
        'subject_id' => $sub2->id,
        'teacher_id' => $teacherA->id,
        'day_of_week' => 1,
        'start_time' => '08:00',
        'end_time' => '09:30',
    ])->assertUnprocessable()->assertJsonValidationErrors('teacher_id');

    // Teacher visibility: teacherA sees 1 schedule, teacherB sees 0
    $this->actingAs($teacherA)
        ->getJson(route('hadir.api.schedules.index', ['current_team' => $team->slug]))
        ->assertOk()
        ->assertJsonCount(1, 'data');

    $this->actingAs($teacherB)
        ->getJson(route('hadir.api.schedules.index', ['current_team' => $team->slug]))
        ->assertOk()
        ->assertJsonCount(0, 'data');
});

test('arrival and departure attendance lifecycle, close auto-alpa, notifications, appeals, and reports work end-to-end', function () {
    [$team, $admin] = createMvpSchool();
    $teacher = addMvpMember($team, SchoolRole::Teacher);
    $otherTeacher = addMvpMember($team, SchoolRole::Teacher);
    $schoolClass = SchoolClass::query()->create(['team_id' => $team->id, 'name' => '7A', 'grade' => 'Kelas 7']);
    $schoolClass->teachers()->attach($teacher->id);

    $studentUser1 = addMvpMember($team, SchoolRole::Student);
    $studentUser2 = addMvpMember($team, SchoolRole::Student);
    $student1 = Student::query()->create([
        'team_id' => $team->id,
        'school_class_id' => $schoolClass->id,
        'user_id' => $studentUser1->id,
        'student_number' => '2607001',
        'name' => 'Siswa Hadir',
        'is_active' => true,
    ]);
    $student2 = Student::query()->create([
        'team_id' => $team->id,
        'school_class_id' => $schoolClass->id,
        'user_id' => $studentUser2->id,
        'student_number' => '2607002',
        'name' => 'Siswa Alpa',
        'is_active' => true,
    ]);

    $parentUser = addMvpMember($team, SchoolRole::Parent);
    ParentStudent::query()->create([
        'team_id' => $team->id,
        'parent_user_id' => $parentUser->id,
        'student_id' => $student1->id,
        'relationship' => 'ibu',
        'is_primary' => true,
        'is_active' => true,
    ]);

    // Teacher creates arrival session
    $arrivalResp = $this->actingAs($teacher)->postJson(route('hadir.api.sessions.store', ['current_team' => $team->slug]), [
        'school_class_id' => $schoolClass->id,
        'session_type' => 'arrival',
        'starts_at' => now()->subMinutes(5)->toIso8601String(),
        'ends_at' => now()->addMinutes(55)->toIso8601String(),
    ])->assertCreated();
    $arrivalSessionId = $arrivalResp->json('data.id');

    // CRITICAL: No premature alpa records while session is open!
    expect(AttendanceRecord::query()->where('attendance_session_id', $arrivalSessionId)->count())->toBe(0);

    // Teacher can also open departure session without colliding with arrival
    $departureResp = $this->postJson(route('hadir.api.sessions.store', ['current_team' => $team->slug]), [
        'school_class_id' => $schoolClass->id,
        'session_type' => 'departure',
        'starts_at' => now()->subMinutes(1)->toIso8601String(),
        'ends_at' => now()->addMinutes(55)->toIso8601String(),
    ])->assertCreated();
    $departureSessionId = $departureResp->json('data.id');

    // Generate QR for arrival
    $token = Str::random(64);
    AttendanceSession::query()->findOrFail($arrivalSessionId)->update([
        'qr_token_hash' => hash('sha256', $token),
        'qr_expires_at' => now()->addMinutes(5),
    ]);

    // Student 1 scans arrival QR
    $this->actingAs($studentUser1)->postJson(route('hadir.api.attendance.scan', ['current_team' => $team->slug]), [
        'token' => $token,
    ])->assertOk()->assertJsonPath('data.session_type', 'arrival');

    // Duplicate scan rejected
    $this->postJson(route('hadir.api.attendance.scan', ['current_team' => $team->slug]), [
        'token' => $token,
    ])->assertConflict();

    // Parent and Student received notification
    expect(HadirNotification::query()->where('user_id', $parentUser->id)->where('type', 'attendance_recorded')->count())->toBe(1)
        ->and(HadirNotification::query()->where('user_id', $studentUser1->id)->where('type', 'attendance_recorded')->count())->toBe(1);

    // Close arrival session -> student 2 automatically marked alpa
    $this->actingAs($teacher)->postJson(route('hadir.api.sessions.close', [
        'current_team' => $team->slug,
        'attendanceSession' => $arrivalSessionId,
    ]))->assertOk();

    $alpaRecord = AttendanceRecord::query()
        ->where('attendance_session_id', $arrivalSessionId)
        ->where('student_id', $student2->id)
        ->firstOrFail();
    expect($alpaRecord->status)->toBe('alpa');

    // Departure session stays independent
    expect(AttendanceSession::query()->findOrFail($departureSessionId)->status)->toBe('open');

    // Parent security: cannot view student2 who is not linked
    $this->actingAs($parentUser)
        ->get(route('hadir.parent.home', ['student_id' => $student2->id]))
        ->assertForbidden();

    // Parent can view student1
    $this->actingAs($parentUser)
        ->get(route('hadir.parent.home', ['student_id' => $student1->id]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('hadir/parent-home')
            ->where('selectedChildId', $student1->id));

    // Parent cannot submit appeal for unlinked student2
    $this->actingAs($parentUser)->postJson(route('hadir.api.appeals.store', ['current_team' => $team->slug]), [
        'attendance_record_id' => $alpaRecord->id,
        'requested_status' => 'izin',
        'reason' => 'Percobaan akses siswa lain yang tidak valid.',
    ])->assertForbidden();

    // Student2 submits appeal for their own alpa record
    $appealResp = $this->actingAs($studentUser2)->postJson(route('hadir.api.appeals.store', ['current_team' => $team->slug]), [
        'attendance_record_id' => $alpaRecord->id,
        'requested_status' => 'izin',
        'reason' => 'Sakit demam dengan surat keterangan dokter.',
    ])->assertCreated();
    $appealId = $appealResp->json('data.id');

    // Student2 can edit pending appeal
    $this->patchJson(route('hadir.api.appeals.update', ['current_team' => $team->slug, 'attendanceAppeal' => $appealId]), [
        'reason' => 'Sakit demam dan surat izin sudah dikirim ke wali kelas.',
    ])->assertOk();

    // Unassigned teacher cannot review appeal
    $this->actingAs($otherTeacher)->postJson(route('hadir.api.appeals.review', [
        'current_team' => $team->slug,
        'attendanceAppeal' => $appealId,
    ]), [
        'decision' => 'approved',
        'review_note' => 'Tidak berwenang.',
    ])->assertForbidden();

    // Assigned teacher approves appeal -> record updated + audit trail created + student notified
    $this->actingAs($teacher)->postJson(route('hadir.api.appeals.review', [
        'current_team' => $team->slug,
        'attendanceAppeal' => $appealId,
    ]), [
        'decision' => 'approved',
        'review_note' => 'Surat izin dokter telah diverifikasi.',
    ])->assertOk();

    expect($alpaRecord->fresh()->status)->toBe('izin')
        ->and(AttendanceAppeal::query()->findOrFail($appealId)->status)->toBe('approved');
    $this->assertDatabaseHas('attendance_record_edits', [
        'attendance_record_id' => $alpaRecord->id,
        'before_status' => 'alpa',
        'after_status' => 'izin',
        'changed_by' => $teacher->id,
    ]);

    // Reports & CSV export reflect actual database records
    $this->actingAs($admin)->getJson(route('hadir.api.reports.attendance', [
        'current_team' => $team->slug,
        'from' => now()->toDateString(),
        'to' => now()->toDateString(),
    ]))->assertOk()
        ->assertJsonPath('data.total.hadir', 1)
        ->assertJsonPath('data.total.izin', 1)
        ->assertJsonPath('data.total.alpa', 0)
        ->assertJsonCount(2, 'data.per_siswa');

    $csvResponse = $this->get(route('hadir.api.reports.attendance.export', [
        'current_team' => $team->slug,
        'from' => now()->toDateString(),
        'to' => now()->toDateString(),
    ]))->assertOk();
    expect($csvResponse->headers->get('content-type'))->toContain('text/csv')
        ->and($csvResponse->getContent())->toContain('Siswa Hadir');
});

test('deactivated accounts cannot authenticate and admin cannot deactivate self', function () {
    [$team, $admin] = createMvpSchool();
    $teacher = addMvpMember($team, SchoolRole::Teacher);

    $this->actingAs($admin)->patchJson(route('hadir.api.users.update', [
        'current_team' => $team->slug,
        'user' => $admin->id,
    ]), ['is_active' => false])->assertConflict();

    $this->patchJson(route('hadir.api.users.update', [
        'current_team' => $team->slug,
        'user' => $teacher->id,
    ]), ['is_active' => false])->assertOk();

    $this->post('/logout');

    $this->post(route('login.store'), [
        'identifier' => $teacher->email,
        'password' => 'password',
        'audience' => 'teacher',
    ])->assertSessionHasErrors('identifier');

    $this->assertGuest();
});
