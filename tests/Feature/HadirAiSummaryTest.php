<?php

use App\Enums\SchoolRole;
use App\Enums\TeamRole;
use App\Models\Student;
use App\Services\Hadir\AttendanceSummaryService;
use Carbon\CarbonImmutable;
use Illuminate\Http\Client\Request as ClientRequest;
use Illuminate\Support\Facades\Http;

test('configured Gemini and Groq providers summarize aggregate attendance only', function (string $provider) {
    [$team, $admin] = createHadirSchool();
    $schoolClass = createHadirClass($team);
    $student = Student::query()->create([
        'team_id' => $team->id,
        'school_class_id' => $schoolClass->id,
        'student_number' => '2410001',
        'name' => 'Nama Siswa Privat',
    ]);
    $session = createHadirSession($team, $schoolClass, $admin, $student);
    $session->records()->firstOrFail()->update(['status' => 'hadir']);

    config([
        'hadir.ai.provider' => $provider,
        'services.gemini.api_key' => 'gemini-test-key',
        'services.gemini.model' => 'gemini-test-model',
        'services.groq.api_key' => 'groq-test-key',
        'services.groq.model' => 'groq-test-model',
    ]);
    Http::fake([
        'generativelanguage.googleapis.com/*' => Http::response([
            'candidates' => [['content' => ['parts' => [['text' => 'Kehadiran pada periode ini tercatat.']]]]],
        ]),
        'api.groq.com/*' => Http::response([
            'choices' => [['message' => ['content' => 'Kehadiran pada periode ini tercatat.']]],
        ]),
    ]);

    $response = $this->actingAs($admin)->postJson(route('hadir.api.reports.attendance.ai', [
        'current_team' => $team->slug,
    ]), [
        'from' => now()->toDateString(),
        'to' => now()->toDateString(),
    ]);

    $response->assertOk()
        ->assertJsonPath('data.provider', $provider === 'gemini' ? 'Gemini' : 'Groq')
        ->assertJsonPath('data.model', $provider === 'gemini' ? 'gemini-test-model' : 'groq-test-model')
        ->assertJsonPath('data.summary', 'Kehadiran pada periode ini tercatat.');

    Http::assertSent(function (ClientRequest $request) use ($provider): bool {
        $content = $request->body();

        return ($provider === 'gemini'
                ? str_contains($request->url(), 'generativelanguage.googleapis.com')
                    && $request->hasHeader('X-Goog-Api-Key', 'gemini-test-key')
                : str_contains($request->url(), 'api.groq.com/openai/v1/chat/completions')
                    && $request->hasHeader('Authorization', 'Bearer groq-test-key'))
            && ! str_contains($content, 'Nama Siswa Privat');
    });
})->with(['gemini', 'groq']);

test('AI reports require the configured provider key', function () {
    [$team, $admin] = createHadirSchool();
    config([
        'hadir.ai.provider' => 'gemini',
        'services.gemini.api_key' => null,
    ]);
    Http::preventStrayRequests();

    $this->actingAs($admin)->postJson(route('hadir.api.reports.attendance.ai', [
        'current_team' => $team->slug,
    ]), [
        'from' => now()->toDateString(),
        'to' => now()->toDateString(),
    ])->assertServiceUnavailable();
});

test('teacher attendance summaries contain only assigned classes', function () {
    [$team, $admin] = createHadirSchool();
    $teacher = addHadirMember($team, SchoolRole::Teacher, TeamRole::Member);
    $assignedClass = createHadirClass($team, 'Kelas 7A');
    $unassignedClass = createHadirClass($team, 'Kelas 7B');
    $assignedClass->teachers()->attach($teacher->id);

    foreach ([$assignedClass, $unassignedClass] as $index => $schoolClass) {
        $student = Student::query()->create([
            'team_id' => $team->id,
            'school_class_id' => $schoolClass->id,
            'student_number' => '241000'.($index + 2),
            'name' => 'Siswa '.$index,
        ]);
        $session = createHadirSession($team, $schoolClass, $admin, $student);
        $session->records()->firstOrFail()->update(['status' => 'hadir']);
    }

    $summary = app(AttendanceSummaryService::class)->summarize(
        $team,
        CarbonImmutable::now()->startOfDay(),
        CarbonImmutable::now()->endOfDay(),
        $teacher,
    );

    expect($summary['jumlah_sesi'])->toBe(1)
        ->and($summary['per_kelas'][0]['label'])->toBe('Kelas 7A');
});
