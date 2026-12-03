<?php

use App\Enums\SchoolRole;
use App\Enums\TeamRole;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\StudentImportBatch;
use App\Models\Team;
use App\Models\User;
use App\Services\Hadir\StudentSpreadsheetService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

/** @return array{Team, User} */
function createImportSchool(): array
{
    $admin = User::factory()->create();
    $team = $admin->currentTeam;
    $team->memberships()
        ->where('user_id', $admin->id)
        ->update(['school_role' => SchoolRole::Admin->value]);

    return [$team, $admin];
}

function addImportMember(Team $team, SchoolRole $role): User
{
    $user = User::factory()->create();
    $team->memberships()->create([
        'user_id' => $user->id,
        'role' => TeamRole::Member,
        'school_role' => $role,
    ]);
    $user->update(['current_team_id' => $team->id]);

    return $user;
}

function createImportClass(Team $team, string $name = 'Kelas 7A'): SchoolClass
{
    return SchoolClass::query()->create([
        'team_id' => $team->id,
        'name' => $name,
        'grade' => 'Kelas 7',
    ]);
}

function buildTestXlsxFile(array $rows, string $filename = 'siswa.xlsx'): UploadedFile
{
    $tempPath = tempnam(sys_get_temp_dir(), 'test_xlsx_');
    $zip = new ZipArchive;
    $zip->open($tempPath, ZipArchive::CREATE | ZipArchive::OVERWRITE);

    $zip->addFromString('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        .'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        .'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        .'<Default Extension="xml" ContentType="application/xml"/>'
        .'<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
        .'<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        .'</Types>');
    $zip->addFromString('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
        .'</Relationships>');
    $zip->addFromString('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        .'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        .'<sheets><sheet name="Siswa" sheetId="1" r:id="rId1"/></sheets>'
        .'</workbook>');
    $zip->addFromString('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
        .'</Relationships>');

    $sheetRowsXml = '';
    foreach ($rows as $rowIndex => $cells) {
        $excelRow = $rowIndex + 1;
        $cellsXml = '';
        foreach ($cells as $colIndex => $value) {
            $colLetter = chr(65 + $colIndex);
            $escaped = htmlspecialchars((string) $value, ENT_XML1 | ENT_COMPAT, 'UTF-8');
            $cellsXml .= "<c r=\"{$colLetter}{$excelRow}\" t=\"inlineStr\"><is><t>{$escaped}</t></is></c>";
        }
        $sheetRowsXml .= "<row r=\"{$excelRow}\">{$cellsXml}</row>";
    }

    $zip->addFromString('xl/worksheets/sheet1.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        .'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        ."<sheetData>{$sheetRowsXml}</sheetData>"
        .'</worksheet>');
    $zip->close();

    return new UploadedFile(
        $tempPath,
        $filename,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        null,
        true,
    );
}

test('admin can preview and confirm a valid CSV import and student can login with NIS and must change password', function () {
    Storage::fake('local');
    [$team, $admin] = createImportSchool();
    $schoolClass = createImportClass($team, 'Kelas 7A');

    $csv = "NIS,Nama,Kelas,Username,Jenis Kelamin\n2407101,Budi Santoso,Kelas 7A,,L\n2407102,Siti Aminah,Kelas 7A,siti.aminah,P\n";
    $file = UploadedFile::fake()->createWithContent('siswa.csv', $csv);

    $preview = $this->actingAs($admin)->postJson(route('hadir.api.student-imports.preview', [
        'current_team' => $team->slug,
    ]), ['file' => $file]);

    $preview->assertCreated()
        ->assertJsonPath('data.status', 'preview')
        ->assertJsonPath('data.total_rows', 2)
        ->assertJsonPath('data.valid_rows', 2)
        ->assertJsonPath('data.invalid_rows', 0);

    // Data must NOT be saved before confirmation
    expect(Student::query()->count())->toBe(0);
    expect(User::query()->count())->toBe(1);

    $batchId = $preview->json('data.id');
    $batch = StudentImportBatch::query()->findOrFail($batchId);
    expect($batch->storage_path)->not->toBeNull();

    $confirm = $this->actingAs($admin)->postJson(route('hadir.api.student-imports.confirm', [
        'current_team' => $team->slug,
        'studentImportBatch' => $batchId,
    ]));

    $confirm->assertOk()
        ->assertJsonPath('data.status', 'completed')
        ->assertJsonPath('data.imported_count', 2)
        ->assertJsonPath('data.failed_count', 0);

    // Temporary file is removed after completion
    expect($batch->fresh()->storage_path)->toBeNull();
    Storage::disk('local')->assertMissing((string) $batch->storage_path);

    // Profiles and User accounts are created and linked
    $student = Student::query()->where('student_number', '2407101')->firstOrFail();
    expect($student->school_class_id)->toBe($schoolClass->id)
        ->and($student->gender)->toBe('L')
        ->and($student->user)->not->toBeNull()
        ->and($student->user->must_change_password)->toBeTrue()
        ->and(Hash::check('2407101', $student->user->password))->toBeTrue();

    // Repeated confirm request does not create duplicate accounts
    $this->actingAs($admin)->postJson(route('hadir.api.student-imports.confirm', [
        'current_team' => $team->slug,
        'studentImportBatch' => $batchId,
    ]))->assertConflict();

    // Student can log in with NIS + temporary password and is forced to change password
    $this->post(route('logout'));
    $login = $this->post(route('login.store'), [
        'identifier' => '2407101',
        'password' => '2407101',
        'audience' => 'student',
    ]);
    $login->assertRedirect(route('password.first-login.edit'));
});

test('admin can preview and confirm a valid XLSX import', function () {
    Storage::fake('local');
    [$team, $admin] = createImportSchool();
    createImportClass($team, 'Kelas 8A');

    $xlsxFile = buildTestXlsxFile([
        ['NIS', 'Nama Siswa', 'Kelas'],
        ['2408101', 'Rizky Pratama', 'Kelas 8A'],
    ]);

    $preview = $this->actingAs($admin)->postJson(route('hadir.api.student-imports.preview', [
        'current_team' => $team->slug,
    ]), ['file' => $xlsxFile]);

    $preview->assertCreated()
        ->assertJsonPath('data.file_type', 'xlsx')
        ->assertJsonPath('data.valid_rows', 1);

    $batchId = $preview->json('data.id');
    $this->actingAs($admin)->postJson(route('hadir.api.student-imports.confirm', [
        'current_team' => $team->slug,
        'studentImportBatch' => $batchId,
    ]))->assertOk()->assertJsonPath('data.imported_count', 1);

    expect(Student::query()->where('student_number', '2408101')->exists())->toBeTrue();
});

test('preview flags in-file duplicates, existing NIS, unknown class, and empty required columns without importing invalid rows', function () {
    Storage::fake('local');
    [$team, $admin] = createImportSchool();
    $class7A = createImportClass($team, 'Kelas 7A');
    $inactiveClass = SchoolClass::query()->create([
        'team_id' => $team->id,
        'name' => 'Kelas Arsip',
        'grade' => 'Kelas 7',
        'is_active' => false,
    ]);

    Student::query()->create([
        'team_id' => $team->id,
        'school_class_id' => $class7A->id,
        'student_number' => '2407999',
        'name' => 'Siswa Lama',
    ]);

    $csv = implode("\n", [
        'NIS,Nama,Kelas',
        '2407201,Siswa Valid,Kelas 7A',
        '2407201,Siswa Duplikat File,Kelas 7A',
        '2407999,Siswa Sudah Ada,Kelas 7A',
        '2407202,Kelas Tidak Ada,Kelas 9Z',
        '2407203,Kelas Nonaktif,'.$inactiveClass->name,
        ',Tanpa NIS,Kelas 7A',
        '2407204,,Kelas 7A',
    ]);
    $file = UploadedFile::fake()->createWithContent('mixed.csv', $csv);

    $preview = $this->actingAs($admin)->postJson(route('hadir.api.student-imports.preview', [
        'current_team' => $team->slug,
    ]), ['file' => $file]);

    $preview->assertCreated()
        ->assertJsonPath('data.total_rows', 7)
        ->assertJsonPath('data.valid_rows', 1)
        ->assertJsonPath('data.invalid_rows', 6);

    $batchId = $preview->json('data.id');

    $confirm = $this->actingAs($admin)->postJson(route('hadir.api.student-imports.confirm', [
        'current_team' => $team->slug,
        'studentImportBatch' => $batchId,
    ]));
    $confirm->assertOk()
        ->assertJsonPath('data.imported_count', 1)
        ->assertJsonPath('data.failed_count', 6);

    expect(Student::query()->count())->toBe(2);

    // Downloadable error report CSV contains failed rows
    $errorCsv = $this->actingAs($admin)->get(route('hadir.api.student-imports.errors', [
        'current_team' => $team->slug,
        'studentImportBatch' => $batchId,
    ]));
    $errorCsv->assertOk();
    expect($errorCsv->getContent())->toContain('2407999')->toContain('Kelas 9Z');
});

test('unsupported, empty, or corrupted files and missing required headers are rejected', function () {
    Storage::fake('local');
    [$team, $admin] = createImportSchool();
    $url = route('hadir.api.student-imports.preview', ['current_team' => $team->slug]);

    $this->actingAs($admin)->postJson($url, [
        'file' => UploadedFile::fake()->createWithContent('notes.txt', 'hello'),
    ])->assertUnprocessable();

    $this->actingAs($admin)->postJson($url, [
        'file' => UploadedFile::fake()->createWithContent('empty.csv', ''),
    ])->assertUnprocessable();

    $this->actingAs($admin)->postJson($url, [
        'file' => UploadedFile::fake()->createWithContent('corrupt.xlsx', 'not-a-zip-archive'),
    ])->assertUnprocessable();

    // NISN must not silently substitute for NIS
    $this->actingAs($admin)->postJson($url, [
        'file' => UploadedFile::fake()->createWithContent('wrong-header.csv', "NISN,Nama,Kelas\n123456,Budi,Kelas 7A\n"),
    ])->assertUnprocessable();
});

test('non-admin users cannot access student import and admins cannot access other tenants batches', function () {
    Storage::fake('local');
    [$team, $admin] = createImportSchool();
    $teacher = addImportMember($team, SchoolRole::Teacher);
    $parent = addImportMember($team, SchoolRole::Parent);
    createImportClass($team, 'Kelas 7A');

    $file = UploadedFile::fake()->createWithContent('siswa.csv', "NIS,Nama,Kelas\n2407301,Anak Uji,Kelas 7A\n");

    $this->actingAs($teacher)->postJson(route('hadir.api.student-imports.preview', [
        'current_team' => $team->slug,
    ]), ['file' => $file])->assertForbidden();

    $this->actingAs($parent)->postJson(route('hadir.api.student-imports.preview', [
        'current_team' => $team->slug,
    ]), ['file' => $file])->assertForbidden();

    $preview = $this->actingAs($admin)->postJson(route('hadir.api.student-imports.preview', [
        'current_team' => $team->slug,
    ]), ['file' => $file])->assertCreated();

    $batchId = $preview->json('data.id');

    [$otherTeam, $otherAdmin] = createImportSchool();
    $this->actingAs($otherAdmin)->postJson(route('hadir.api.student-imports.confirm', [
        'current_team' => $otherTeam->slug,
        'studentImportBatch' => $batchId,
    ]))->assertNotFound();

    $this->actingAs($otherAdmin)->get(route('hadir.api.student-imports.errors', [
        'current_team' => $otherTeam->slug,
        'studentImportBatch' => $batchId,
    ]))->assertNotFound();
});

test('savepoint rollback prevents partial user or student records when a row fails during confirm', function () {
    Storage::fake('local');
    [$team, $admin] = createImportSchool();
    createImportClass($team, 'Kelas 7A');

    $csv = "NIS,Nama,Kelas\n2407401,Siswa Satu,Kelas 7A\n2407402,Siswa Dua,Kelas 7A\n";
    $preview = $this->actingAs($admin)->postJson(route('hadir.api.student-imports.preview', [
        'current_team' => $team->slug,
    ]), ['file' => UploadedFile::fake()->createWithContent('siswa.csv', $csv)])->assertCreated();

    $batchId = $preview->json('data.id');

    // Simulate concurrent user creation with the same email before confirm runs
    User::factory()->create(['email' => 'siswa.2407402@akun.hadir.invalid']);

    $confirm = $this->actingAs($admin)->postJson(route('hadir.api.student-imports.confirm', [
        'current_team' => $team->slug,
        'studentImportBatch' => $batchId,
    ]))->assertOk();

    $confirm->assertJsonPath('data.imported_count', 1)
        ->assertJsonPath('data.failed_count', 1);

    expect(Student::query()->where('student_number', '2407401')->exists())->toBeTrue()
        ->and(Student::query()->where('student_number', '2407402')->exists())->toBeFalse();
});

test('admin can download CSV and XLSX import templates', function () {
    [$team, $admin] = createImportSchool();

    $csvResponse = $this->actingAs($admin)->get(route('hadir.api.student-imports.template', [
        'current_team' => $team->slug,
        'format' => 'csv',
    ]));
    $csvResponse->assertOk();
    expect($csvResponse->getContent())->toContain('NIS,Nama,Kelas');

    $xlsxResponse = $this->actingAs($admin)->get(route('hadir.api.student-imports.template', [
        'current_team' => $team->slug,
        'format' => 'xlsx',
    ]));
    $xlsxResponse->assertOk();

    // Verify generated XLSX is readable by our own spreadsheet service
    $temp = tempnam(sys_get_temp_dir(), 'tpl_verify_');
    file_put_contents($temp, $xlsxResponse->getContent());
    $parsed = app(StudentSpreadsheetService::class)->parse($temp, 'xlsx');
    @unlink($temp);

    expect($parsed[0])->toBe(['NIS', 'Nama', 'Kelas', 'Username', 'Jenis Kelamin']);
});
