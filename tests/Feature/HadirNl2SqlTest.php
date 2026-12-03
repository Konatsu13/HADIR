<?php

use App\Enums\SchoolRole;
use App\Enums\TeamRole;
use App\Models\AiQueryLog;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\Team;
use App\Models\User;
use App\Services\Hadir\NlpQueryService;
use Illuminate\Support\Facades\Http;

/** @return array{Team, User} */
function createAiSchool(): array
{
    $admin = User::factory()->create();
    $team = $admin->currentTeam;
    $team->memberships()
        ->where('user_id', $admin->id)
        ->update(['school_role' => SchoolRole::Admin->value, 'is_active' => true]);

    return [$team, $admin];
}

function addAiMember(Team $team, SchoolRole $role): User
{
    $user = User::factory()->create(['must_change_password' => false]);
    $team->memberships()->create([
        'user_id' => $user->id,
        'role' => TeamRole::Member,
        'school_role' => $role,
        'is_active' => true,
    ]);
    $user->update(['current_team_id' => $team->id]);

    return $user;
}

test('NL2SQL works with both Groq and Gemini providers using actual database rows and logs queries', function (string $provider) {
    [$team, $admin] = createAiSchool();
    $schoolClass = SchoolClass::query()->create(['team_id' => $team->id, 'name' => '8A', 'grade' => 'Kelas 8']);
    Student::query()->create([
        'team_id' => $team->id,
        'school_class_id' => $schoolClass->id,
        'student_number' => '2608001',
        'name' => 'Siswa Satu',
        'is_active' => true,
    ]);
    Student::query()->create([
        'team_id' => $team->id,
        'school_class_id' => $schoolClass->id,
        'student_number' => '2608002',
        'name' => 'Siswa Dua',
        'is_active' => true,
    ]);

    config([
        'services.gemini.api_key' => 'gemini-test-key',
        'services.gemini.model' => 'gemini-test-model',
        'services.groq.api_key' => 'groq-test-key',
        'services.groq.model' => 'groq-test-model',
    ]);

    $planJson = json_encode([
        'resource' => 'students',
        'select' => [],
        'aggregations' => [['fn' => 'count', 'field' => '*', 'alias' => 'total_siswa']],
        'filters' => [['field' => 'is_active', 'op' => '=', 'value' => true]],
        'limit' => 10,
    ]);

    Http::fake([
        'generativelanguage.googleapis.com/*' => Http::sequence()
            ->push(['candidates' => [['content' => ['parts' => [['text' => $planJson]]]]]])
            ->push(['candidates' => [['content' => ['parts' => [['text' => 'Jumlah siswa aktif saat ini adalah 2 siswa.']]]]]]),
        'api.groq.com/*' => Http::sequence()
            ->push(['choices' => [['message' => ['content' => $planJson]]]])
            ->push(['choices' => [['message' => ['content' => 'Jumlah siswa aktif saat ini adalah 2 siswa.']]]]),
    ]);

    $response = $this->actingAs($admin)->postJson(route('hadir.api.ai.query', [
        'current_team' => $team->slug,
    ]), [
        'question' => 'Berapa jumlah siswa aktif di sekolah ini?',
        'provider' => $provider,
    ]);

    $response->assertOk()
        ->assertJsonPath('data.provider_key', $provider)
        ->assertJsonPath('data.row_count', 1)
        ->assertJsonPath('data.rows.0.total_siswa', 2)
        ->assertJsonPath('data.answer', 'Jumlah siswa aktif saat ini adalah 2 siswa.');

    expect($response->json('data.sql'))->toStartWith('select COUNT(*) as total_siswa from "students"')
        ->and(AiQueryLog::query()->where('team_id', $team->id)->where('status', 'success')->count())->toBe(1);
})->with(['groq', 'gemini']);

test('NL2SQL returns configuration error 503 when selected provider key is missing', function () {
    [$team, $admin] = createAiSchool();
    config([
        'services.groq.api_key' => null,
    ]);
    Http::preventStrayRequests();

    $this->actingAs($admin)->postJson(route('hadir.api.ai.query', [
        'current_team' => $team->slug,
    ]), [
        'question' => 'Berapa jumlah siswa?',
        'provider' => 'groq',
    ])->assertServiceUnavailable()
        ->assertJsonPath('configuration_error', 'GROQ_API_KEY belum dikonfigurasi pada server.');
});

test('NL2SQL strictly rejects raw SQL, write operations, and non-allowlisted tables or columns', function () {
    [$team, $admin] = createAiSchool();
    $nlp = app(NlpQueryService::class);

    expect(fn () => $nlp->validatePlan(['sql' => 'DELETE FROM students']))->toThrow(InvalidArgumentException::class)
        ->and(fn () => $nlp->validatePlan(['resource' => 'users', 'select' => ['password']]))->toThrow(InvalidArgumentException::class)
        ->and(fn () => $nlp->validatePlan(['resource' => 'students', 'select' => ['password']]))->toThrow(InvalidArgumentException::class)
        ->and(fn () => $nlp->validatePlan([
            'resource' => 'students',
            'filters' => [['field' => 'student_name', 'op' => 'DROP TABLE', 'value' => 'x']],
        ]))->toThrow(InvalidArgumentException::class);

    config(['services.gemini.api_key' => 'gemini-test-key']);
    Http::fake([
        'generativelanguage.googleapis.com/*' => Http::response([
            'candidates' => [['content' => ['parts' => [['text' => json_encode(['sql' => 'DROP TABLE users;'])]]]]],
        ]),
    ]);

    $this->actingAs($admin)->postJson(route('hadir.api.ai.query', [
        'current_team' => $team->slug,
    ]), [
        'question' => 'Hapus semua data siswa',
        'provider' => 'gemini',
    ])->assertUnprocessable();

    expect(AiQueryLog::query()->where('team_id', $team->id)->where('status', 'rejected')->count())->toBe(1);
});

test('NL2SQL scopes teacher queries to assigned classes and rejects students and parents', function () {
    [$team, $admin] = createAiSchool();
    $teacher = addAiMember($team, SchoolRole::Teacher);
    $studentUser = addAiMember($team, SchoolRole::Student);
    $parentUser = addAiMember($team, SchoolRole::Parent);

    $assignedClass = SchoolClass::query()->create(['team_id' => $team->id, 'name' => '9A', 'grade' => 'Kelas 9']);
    $assignedClass->teachers()->attach($teacher->id);
    $otherClass = SchoolClass::query()->create(['team_id' => $team->id, 'name' => '9B', 'grade' => 'Kelas 9']);

    Student::query()->create([
        'team_id' => $team->id,
        'school_class_id' => $assignedClass->id,
        'student_number' => '2609001',
        'name' => 'Siswa Kelas Guru',
    ]);
    Student::query()->create([
        'team_id' => $team->id,
        'school_class_id' => $otherClass->id,
        'student_number' => '2609002',
        'name' => 'Siswa Kelas Lain',
    ]);

    // Student & Parent forbidden
    $this->actingAs($studentUser)->postJson(route('hadir.api.ai.query', ['current_team' => $team->slug]), [
        'question' => 'Berapa jumlah siswa?',
        'provider' => 'groq',
    ])->assertForbidden();

    $this->actingAs($parentUser)->postJson(route('hadir.api.ai.query', ['current_team' => $team->slug]), [
        'question' => 'Berapa jumlah siswa?',
        'provider' => 'groq',
    ])->assertForbidden();

    // Teacher executes plan across students -> only sees assigned class student (count = 1)
    config(['services.groq.api_key' => 'groq-test-key']);
    $planJson = json_encode([
        'resource' => 'students',
        'select' => ['student_name', 'class_name'],
        'limit' => 20,
    ]);

    Http::fake([
        'api.groq.com/*' => Http::sequence()
            ->push(['choices' => [['message' => ['content' => $planJson]]]])
            ->push(['choices' => [['message' => ['content' => 'Terdapat 1 siswa di kelas Anda: Siswa Kelas Guru (9A).']]]]),
    ]);

    $response = $this->actingAs($teacher)->postJson(route('hadir.api.ai.query', [
        'current_team' => $team->slug,
    ]), [
        'question' => 'Siapa saja siswa saya?',
        'provider' => 'groq',
    ]);

    $response->assertOk()
        ->assertJsonPath('data.row_count', 1)
        ->assertJsonPath('data.rows.0.student_name', 'Siswa Kelas Guru');
});

test('NL2SQL returns empty rows honestly without fabricating data when database has no matches', function () {
    [$team, $admin] = createAiSchool();
    $schoolClass = SchoolClass::query()->create(['team_id' => $team->id, 'name' => '7C', 'grade' => 'Kelas 7']);
    $student = Student::query()->create([
        'team_id' => $team->id,
        'school_class_id' => $schoolClass->id,
        'student_number' => '2607999',
        'name' => 'Siswa Rajin',
    ]);
    $session = AttendanceSession::query()->create([
        'team_id' => $team->id,
        'school_class_id' => $schoolClass->id,
        'created_by' => $admin->id,
        'starts_at' => now()->subHour(),
        'ends_at' => now()->addHour(),
        'status' => 'closed',
        'session_type' => 'arrival',
    ]);
    AttendanceRecord::query()->create([
        'attendance_session_id' => $session->id,
        'student_id' => $student->id,
        'status' => 'hadir',
        'source' => 'qr',
    ]);

    config(['services.gemini.api_key' => 'gemini-test-key']);
    $planJson = json_encode([
        'resource' => 'attendance_records',
        'select' => ['student_name', 'class_name', 'status'],
        'filters' => [['field' => 'status', 'op' => '=', 'value' => 'alpa']],
        'limit' => 20,
    ]);

    Http::fake([
        'generativelanguage.googleapis.com/*' => Http::sequence()
            ->push(['candidates' => [['content' => ['parts' => [['text' => $planJson]]]]]])
            ->push(['candidates' => [['content' => ['parts' => [['text' => 'Tidak ada siswa dengan status Alpa di database saat ini.']]]]]]),
    ]);

    $response = $this->actingAs($admin)->postJson(route('hadir.api.ai.query', [
        'current_team' => $team->slug,
    ]), [
        'question' => 'Siapa saja siswa yang Alpa?',
        'provider' => 'gemini',
    ]);

    $response->assertOk()
        ->assertJsonPath('data.row_count', 0)
        ->assertJsonPath('data.rows', []);
});
