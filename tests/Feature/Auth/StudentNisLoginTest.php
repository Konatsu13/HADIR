<?php

use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\Team;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

function makeStudentLoginAccount(array $overrides = []): array
{
    $team = Team::factory()->create();
    $schoolClass = SchoolClass::factory()->create([
        'team_id' => $team->id,
        'name' => 'Kelas Uji',
    ]);
    $user = User::factory()->create();
    $user->forceFill([
        'current_team_id' => null,
        'must_change_password' => true,
    ])->save();

    $student = Student::factory()->create([
        'team_id' => $team->id,
        'school_class_id' => $schoolClass->id,
        'user_id' => $user->id,
        'student_number' => '541251004',
        'name' => 'Murid Uji',
        'gender' => 'L',
        ...$overrides,
    ]);

    return [$user, $student, $team];
}

test('students authenticate with an active NIS and must change their temporary password', function () {
    [$user] = makeStudentLoginAccount();

    $response = $this->post(route('login.store'), [
        'identifier' => '541251004',
        'password' => 'password',
    ]);

    $response->assertRedirect(route('password.first-login.edit'));
    $this->assertAuthenticatedAs($user);
    $this->get(route('hadir.student.home'))
        ->assertRedirect(route('password.first-login.edit'));
});

test('a student can replace their temporary password and open their real student profile', function () {
    [$user] = makeStudentLoginAccount();

    $this->actingAs($user)
        ->put(route('password.first-login.update'), [
            'password' => 'NewStudentPass123!',
            'password_confirmation' => 'NewStudentPass123!',
        ])
        ->assertRedirect(route('hadir.student.home'));

    expect($user->fresh()->must_change_password)->toBeFalse();

    $this->get(route('hadir.student.home'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('hadir/student-home')
            ->where('student.name', 'Murid Uji')
            ->where('student.studentNumber', '541251004')
            ->where('student.className', 'Kelas Uji'),
        );
});

test('inactive students cannot authenticate with their NIS', function () {
    makeStudentLoginAccount(['is_active' => false]);

    $this->post(route('login.store'), [
        'identifier' => '541251004',
        'password' => 'password',
    ]);

    $this->assertGuest();
});

test('ambiguous NIS values cannot authenticate across school teams', function () {
    makeStudentLoginAccount();
    makeStudentLoginAccount([
        'student_number' => '541251004',
        'name' => 'Murid Uji Lain',
    ]);

    $this->post(route('login.store'), [
        'identifier' => '541251004',
        'password' => 'password',
    ]);

    $this->assertGuest();
});

test('students do not gain staff workspace access from their student record', function () {
    [$user, , $team] = makeStudentLoginAccount();
    $user->forceFill(['must_change_password' => false])->save();

    $this->actingAs($user)
        ->get(route('hadir.workspace', ['current_team' => $team->slug]))
        ->assertForbidden();
});
