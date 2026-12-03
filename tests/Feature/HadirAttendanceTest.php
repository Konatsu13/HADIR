<?php

use App\Enums\SchoolRole;
use App\Enums\TeamRole;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\Team;
use App\Models\User;
use Illuminate\Support\Str;

/** @return array{Team, User} */
function createHadirSchool(): array
{
    $admin = User::factory()->create();
    $team = $admin->currentTeam;
    $team->memberships()
        ->where('user_id', $admin->id)
        ->update(['school_role' => SchoolRole::Admin->value]);

    return [$team, $admin];
}

function addHadirMember(Team $team, SchoolRole $role, TeamRole $teamRole = TeamRole::Member): User
{
    $user = User::factory()->create();
    $team->memberships()->create([
        'user_id' => $user->id,
        'role' => $teamRole,
        'school_role' => $role,
    ]);
    $user->update(['current_team_id' => $team->id]);

    return $user;
}

function createHadirClass(Team $team, string $name = 'Kelas 7A'): SchoolClass
{
    return SchoolClass::query()->create([
        'team_id' => $team->id,
        'name' => $name,
        'grade' => 'Kelas 7',
    ]);
}

function createHadirSession(Team $team, SchoolClass $schoolClass, User $creator, Student $student): AttendanceSession
{
    $session = AttendanceSession::query()->create([
        'team_id' => $team->id,
        'school_class_id' => $schoolClass->id,
        'created_by' => $creator->id,
        'starts_at' => now()->subMinutes(2),
        'ends_at' => now()->addMinutes(60),
        'status' => 'open',
    ]);
    $session->records()->create([
        'student_id' => $student->id,
        'status' => 'alpa',
        'source' => 'manual',
    ]);

    return $session;
}

test('admins can create and update school classes and student records', function () {
    [$team, $admin] = createHadirSchool();
    $teacher = addHadirMember($team, SchoolRole::Teacher);

    $classResponse = $this->actingAs($admin)->postJson(route('hadir.api.classes.store', [
        'current_team' => $team->slug,
    ]), [
        'name' => 'Kelas 8A',
        'grade' => 'Kelas 8',
        'teacher_ids' => [$teacher->id],
    ]);

    $classResponse->assertCreated()->assertJsonPath('data.name', 'Kelas 8A');
    $schoolClass = SchoolClass::query()->where('name', 'Kelas 8A')->firstOrFail();
    expect($schoolClass->teachers()->whereKey($teacher->id)->exists())->toBeTrue();

    $studentResponse = $this->postJson(route('hadir.api.students.store', [
        'current_team' => $team->slug,
    ]), [
        'student_number' => '2408001',
        'name' => 'Siswa Contoh',
        'school_class_id' => $schoolClass->id,
    ]);
    $studentResponse->assertCreated();
    $student = Student::query()->firstOrFail();

    $this->patchJson(route('hadir.api.students.update', [
        'current_team' => $team->slug,
        'student' => $student->id,
    ]), ['name' => 'Siswa Diperbarui'])
        ->assertOk()
        ->assertJsonPath('data.name', 'Siswa Diperbarui');

    $this->deleteJson(route('hadir.api.students.destroy', [
        'current_team' => $team->slug,
        'student' => $student->id,
    ]))->assertOk();

    $this->assertSoftDeleted('students', ['id' => $student->id]);
});

test('teachers can only read classes assigned to them and school data stays tenant scoped', function () {
    [$team, $admin] = createHadirSchool();
    $assignedTeacher = addHadirMember($team, SchoolRole::Teacher);
    $otherTeacher = addHadirMember($team, SchoolRole::Teacher);
    $schoolClass = createHadirClass($team);
    $schoolClass->teachers()->attach($assignedTeacher->id);

    $this->actingAs($assignedTeacher)
        ->getJson(route('hadir.api.classes.show', [
            'current_team' => $team->slug,
            'schoolClass' => $schoolClass->id,
        ]))
        ->assertOk();

    $this->actingAs($otherTeacher)
        ->getJson(route('hadir.api.classes.show', [
            'current_team' => $team->slug,
            'schoolClass' => $schoolClass->id,
        ]))
        ->assertForbidden();

    $otherTeamAdmin = User::factory()->create();
    $otherTeam = $otherTeamAdmin->currentTeam;
    $otherTeamAdmin->teamMemberships()
        ->where('team_id', $otherTeam->id)
        ->update(['school_role' => SchoolRole::Admin->value]);

    $this->actingAs($otherTeamAdmin)
        ->getJson(route('hadir.api.classes.show', [
            'current_team' => $otherTeam->slug,
            'schoolClass' => $schoolClass->id,
        ]))
        ->assertNotFound();
});

test('QR attendance records once and rejects repeated scans', function () {
    [$team, $admin] = createHadirSchool();
    $studentUser = addHadirMember($team, SchoolRole::Student);
    $schoolClass = createHadirClass($team);
    $student = Student::query()->create([
        'team_id' => $team->id,
        'school_class_id' => $schoolClass->id,
        'user_id' => $studentUser->id,
        'student_number' => '2407001',
        'name' => 'Siswa QR',
    ]);
    $session = createHadirSession($team, $schoolClass, $admin, $student);

    $token = Str::random(64);
    $session->update([
        'qr_token_hash' => hash('sha256', $token),
        'qr_expires_at' => now()->addMinutes(5),
    ]);

    $scanUrl = route('hadir.api.attendance.scan', ['current_team' => $team->slug]);
    $this->actingAs($studentUser)->postJson($scanUrl, ['token' => $token])
        ->assertOk()
        ->assertJsonPath('message', 'Presensi berhasil tercatat.');

    $record = AttendanceRecord::query()->firstOrFail();
    expect($record->status)->toBe('hadir')
        ->and($record->source)->toBe('qr')
        ->and($record->checked_in_at)->not->toBeNull();

    $this->postJson($scanUrl, ['token' => $token])->assertConflict();
});

test('admins can generate a short-lived QR code for an open attendance session', function () {
    [$team, $admin] = createHadirSchool();
    $schoolClass = createHadirClass($team);
    $student = Student::query()->create([
        'team_id' => $team->id,
        'school_class_id' => $schoolClass->id,
        'student_number' => '2407003',
        'name' => 'Siswa QR Aktif',
    ]);
    $session = createHadirSession($team, $schoolClass, $admin, $student);

    $this->actingAs($admin)->postJson(route('hadir.api.sessions.qr', [
        'current_team' => $team->slug,
        'attendanceSession' => $session->id,
    ]))->assertOk()
        ->assertJsonPath('data.attendance_session_id', $session->id)
        ->assertJsonPath('message', 'QR dibuat. Token lama untuk sesi ini sudah dinonaktifkan.');

    $session->refresh();
    expect($session->qr_token_hash)->not->toBeNull()
        ->and($session->qr_expires_at)->not->toBeNull();
});

test('manual attendance corrections require a reason and create an audit record', function () {
    [$team, $admin] = createHadirSchool();
    $schoolClass = createHadirClass($team);
    $student = Student::query()->create([
        'team_id' => $team->id,
        'school_class_id' => $schoolClass->id,
        'student_number' => '2407002',
        'name' => 'Siswa Koreksi',
    ]);
    $session = createHadirSession($team, $schoolClass, $admin, $student);
    $record = $session->records()->firstOrFail();
    $url = route('hadir.api.sessions.records.update', [
        'current_team' => $team->slug,
        'attendanceSession' => $session->id,
        'attendanceRecord' => $record->id,
    ]);

    $this->actingAs($admin)->patchJson($url, [
        'status' => 'izin',
        'reason' => 'Surat izin diterima',
    ])->assertOk();

    expect($record->fresh()->status)->toBe('izin')
        ->and($record->fresh()->correction_reason)->toBe('Surat izin diterima');
    $this->assertDatabaseHas('attendance_record_edits', [
        'attendance_record_id' => $record->id,
        'before_status' => 'alpa',
        'after_status' => 'izin',
        'changed_by' => $admin->id,
    ]);

    $this->patchJson($url, ['status' => 'hadir'])->assertUnprocessable();
});

test('only admins can create users and role changes cannot remove the final admin', function () {
    [$team, $admin] = createHadirSchool();

    $this->actingAs($admin)->patchJson(route('hadir.api.users.update', [
        'current_team' => $team->slug,
        'user' => $admin->id,
    ]), ['school_role' => SchoolRole::Teacher->value])->assertConflict();

    $teacher = addHadirMember($team, SchoolRole::Teacher);
    $this->actingAs($teacher)->postJson(route('hadir.api.users.store', [
        'current_team' => $team->slug,
    ]), [
        'name' => 'Pengguna Baru',
        'email' => 'new-user@example.test',
        'school_role' => SchoolRole::Student->value,
    ])->assertForbidden();
});

test('admins and assigned teachers can open the HADIR workspace with active students', function () {
    [$team, $admin] = createHadirSchool();
    $teacher = addHadirMember($team, SchoolRole::Teacher);
    $parent = addHadirMember($team, SchoolRole::Parent);

    $assignedClass = createHadirClass($team, 'Kelas 9A');
    $assignedClass->teachers()->attach($teacher->id);
    $otherClass = createHadirClass($team, 'Kelas 9B');

    $activeStudent = Student::query()->create([
        'team_id' => $team->id,
        'school_class_id' => $assignedClass->id,
        'student_number' => '2409001',
        'name' => 'Siswa Aktif',
        'is_active' => true,
    ]);
    Student::query()->create([
        'team_id' => $team->id,
        'school_class_id' => $assignedClass->id,
        'student_number' => '2409002',
        'name' => 'Siswa Nonaktif',
        'is_active' => false,
    ]);
    Student::query()->create([
        'team_id' => $team->id,
        'school_class_id' => $otherClass->id,
        'student_number' => '2409003',
        'name' => 'Siswa Kelas Lain',
        'is_active' => true,
    ]);

    $this->actingAs($admin)
        ->get(route('hadir.workspace', ['current_team' => $team->slug]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('hadir/workspace')
            ->has('students', 2)
            ->where('students.0.id', $activeStudent->id),
        );

    $this->actingAs($teacher)
        ->get(route('hadir.workspace', ['current_team' => $team->slug]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('hadir/workspace')
            ->has('students', 1)
            ->where('students.0.id', $activeStudent->id),
        );

    $this->actingAs($parent)
        ->get(route('hadir.workspace', ['current_team' => $team->slug]))
        ->assertForbidden();
});
