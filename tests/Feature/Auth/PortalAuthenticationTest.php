<?php

use App\Enums\SchoolRole;
use App\Enums\TeamRole;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\Team;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

function createPortalSchoolUser(SchoolRole $role, array $userOverrides = []): array
{
    $team = Team::factory()->create(['is_personal' => false]);
    $user = User::factory()->create($userOverrides);
    $team->memberships()->create([
        'user_id' => $user->id,
        'role' => $role === SchoolRole::Admin ? TeamRole::Admin : TeamRole::Member,
        'school_role' => $role,
    ]);
    $user->forceFill(['current_team_id' => $team->id])->save();
    $user->refresh();

    return [$user, $team];
}

function createPortalStudent(array $userOverrides = []): array
{
    $team = Team::factory()->create(['is_personal' => false]);
    $schoolClass = SchoolClass::factory()->create(['team_id' => $team->id]);
    $user = User::factory()->create([
        'current_team_id' => null,
        'must_change_password' => false,
        ...$userOverrides,
    ]);

    $student = Student::factory()->create([
        'team_id' => $team->id,
        'school_class_id' => $schoolClass->id,
        'user_id' => $user->id,
        'student_number' => '541259999',
        'is_active' => true,
    ]);

    return [$user, $student, $team];
}

test('students can authenticate through the student portal and are redirected to student home', function () {
    [$user, $student] = createPortalStudent();

    $response = $this->post(route('login.store'), [
        'identifier' => $student->student_number,
        'password' => 'password',
        'audience' => 'student',
    ]);

    $this->assertAuthenticatedAs($user);
    $response->assertRedirect(route('hadir.student.home'));
});

test('students cannot authenticate through parent or teacher portals', function (string $audience) {
    [, $student] = createPortalStudent();

    $response = $this->from(route('login', ['audience' => $audience]))->post(route('login.store'), [
        'identifier' => $student->student_number,
        'password' => 'password',
        'audience' => $audience,
    ]);

    $this->assertGuest();
    $response->assertSessionHasErrors('identifier');
})->with(['parent', 'teacher']);

test('parents can authenticate through the parent portal and are redirected to parent home', function () {
    [$parent] = createPortalSchoolUser(SchoolRole::Parent);

    $response = $this->post(route('login.store'), [
        'identifier' => $parent->email,
        'password' => 'password',
        'audience' => 'parent',
    ]);

    $this->assertAuthenticatedAs($parent);
    $response->assertRedirect(route('hadir.parent.home'));

    $this->get(route('hadir.parent.home'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('hadir/parent-home')
            ->where('parent.email', $parent->email),
        );
});

test('parents cannot authenticate through student or teacher portals', function (string $audience) {
    [$parent] = createPortalSchoolUser(SchoolRole::Parent);

    $response = $this->from(route('login', ['audience' => $audience]))->post(route('login.store'), [
        'identifier' => $parent->email,
        'password' => 'password',
        'audience' => $audience,
    ]);

    $this->assertGuest();
    $response->assertSessionHasErrors('identifier');
})->with(['student', 'teacher']);

test('teachers and admins authenticate through the teacher portal and redirect to workspace', function (SchoolRole $role) {
    [$user, $team] = createPortalSchoolUser($role);

    $response = $this->post(route('login.store'), [
        'identifier' => $user->email,
        'password' => 'password',
        'audience' => 'teacher',
    ]);

    $this->assertAuthenticatedAs($user);
    $response->assertRedirect(route('hadir.workspace', ['current_team' => $team->slug]));
})->with([SchoolRole::Teacher, SchoolRole::Admin]);

test('teachers and admins cannot authenticate through student or parent portals', function (SchoolRole $role, string $audience) {
    [$user] = createPortalSchoolUser($role);

    $response = $this->from(route('login', ['audience' => $audience]))->post(route('login.store'), [
        'identifier' => $user->email,
        'password' => 'password',
        'audience' => $audience,
    ]);

    $this->assertGuest();
    $response->assertSessionHasErrors('identifier');
})->with([
    [SchoolRole::Teacher, 'student'],
    [SchoolRole::Teacher, 'parent'],
    [SchoolRole::Admin, 'student'],
    [SchoolRole::Admin, 'parent'],
]);

test('invalid portal audience values are rejected', function () {
    [$admin] = createPortalSchoolUser(SchoolRole::Admin);

    $response = $this->post(route('login.store'), [
        'identifier' => $admin->email,
        'password' => 'password',
        'audience' => 'admin',
    ]);

    $this->assertGuest();
    $response->assertSessionHasErrors('identifier');
});

test('portal homes enforce backend role authorization across roles', function () {
    [$studentUser, , $studentTeam] = createPortalStudent();
    [$parentUser, $parentTeam] = createPortalSchoolUser(SchoolRole::Parent);
    [$teacherUser, $teacherTeam] = createPortalSchoolUser(SchoolRole::Teacher);

    $this->actingAs($studentUser)->get(route('hadir.parent.home'))->assertForbidden();
    $this->actingAs($studentUser)->get(route('hadir.workspace', ['current_team' => $studentTeam->slug]))->assertForbidden();

    $this->actingAs($parentUser)->get(route('hadir.student.home'))->assertForbidden();
    $this->actingAs($parentUser)->get(route('hadir.workspace', ['current_team' => $parentTeam->slug]))->assertForbidden();
    $this->actingAs($parentUser)->get(route('hadir.scan.show', ['current_team' => $parentTeam->slug]))->assertForbidden();

    $this->actingAs($teacherUser)->get(route('hadir.student.home'))->assertForbidden();
    $this->actingAs($teacherUser)->get(route('hadir.parent.home'))->assertForbidden();
});

test('the dashboard route redirects each school role to its HADIR portal', function () {
    [$admin, $adminTeam] = createPortalSchoolUser(SchoolRole::Admin);
    [$teacher, $teacherTeam] = createPortalSchoolUser(SchoolRole::Teacher);
    [$student, , $studentTeam] = createPortalStudent();
    [$parent, $parentTeam] = createPortalSchoolUser(SchoolRole::Parent);

    $studentTeam->memberships()->create([
        'user_id' => $student->id,
        'role' => TeamRole::Member,
        'school_role' => SchoolRole::Student,
        'is_active' => true,
    ]);
    $student->switchTeam($studentTeam);

    $this->actingAs($admin)
        ->get(route('dashboard', ['current_team' => $adminTeam->slug]))
        ->assertRedirect(route('hadir.workspace', ['current_team' => $adminTeam->slug]));

    $this->actingAs($teacher)
        ->get(route('dashboard', ['current_team' => $teacherTeam->slug]))
        ->assertRedirect(route('hadir.workspace', ['current_team' => $teacherTeam->slug]));

    $this->actingAs($student)
        ->get(route('dashboard', ['current_team' => $studentTeam->slug]))
        ->assertRedirect(route('hadir.student.home'));

    $this->actingAs($parent)
        ->get(route('dashboard', ['current_team' => $parentTeam->slug]))
        ->assertRedirect(route('hadir.parent.home'));
});

test('first-login password change redirects each role to its portal', function () {
    [$parent] = createPortalSchoolUser(SchoolRole::Parent, ['must_change_password' => true]);
    [$teacher, $teacherTeam] = createPortalSchoolUser(SchoolRole::Teacher, ['must_change_password' => true]);

    $this->actingAs($parent)
        ->put(route('password.first-login.update'), [
            'password' => 'NewParentPass123!',
            'password_confirmation' => 'NewParentPass123!',
        ])
        ->assertRedirect(route('hadir.parent.home'));

    $this->actingAs($teacher)
        ->put(route('password.first-login.update'), [
            'password' => 'NewTeacherPass123!',
            'password_confirmation' => 'NewTeacherPass123!',
        ])
        ->assertRedirect(route('hadir.workspace', ['current_team' => $teacherTeam->slug]));
});
