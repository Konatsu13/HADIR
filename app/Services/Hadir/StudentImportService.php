<?php

namespace App\Services\Hadir;

use App\Enums\SchoolRole;
use App\Enums\TeamRole;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\StudentImportBatch;
use App\Models\StudentImportRow;
use App\Models\Team;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

class StudentImportService
{
    public function __construct(
        private StudentSpreadsheetService $spreadsheets,
    ) {}

    public function createPreview(Team $team, User $actor, UploadedFile $file): StudentImportBatch
    {
        $extension = strtolower($file->getClientOriginalExtension());
        if (! in_array($extension, ['csv', 'xlsx'], true)) {
            throw ValidationException::withMessages([
                'file' => 'Format file tidak didukung. Gunakan file CSV atau XLSX.',
            ]);
        }

        $storedPath = Storage::disk('local')->putFile("private-imports/{$team->id}", $file);
        if (! is_string($storedPath)) {
            throw new \RuntimeException('Gagal menyimpan file upload sementara.');
        }

        $absolutePath = Storage::disk('local')->path($storedPath);

        try {
            $rawRows = $this->spreadsheets->parse($absolutePath, $extension);
            $headerMap = $this->mapHeaders($rawRows[0]);
            $dataRows = array_slice($rawRows, 1);

            if ($dataRows === []) {
                throw ValidationException::withMessages([
                    'file' => 'File tidak memiliki baris data siswa.',
                ]);
            }

            $existingNis = Student::withTrashed()
                ->where('team_id', $team->id)
                ->pluck('student_number')
                ->map(fn (string $value): string => mb_strtolower(trim($value)))
                ->flip()
                ->all();

            $classesByName = SchoolClass::query()
                ->where('team_id', $team->id)
                ->get()
                ->keyBy(fn (SchoolClass $schoolClass): string => mb_strtolower(trim($schoolClass->name)));

            $existingEmails = User::query()
                ->pluck('email')
                ->map(fn (string $email): string => mb_strtolower(trim($email)))
                ->flip()
                ->all();

            $seenNisInFile = [];
            $seenEmailsInFile = [];
            $evaluatedRows = [];
            $validCount = 0;
            $invalidCount = 0;

            foreach ($dataRows as $index => $rawRow) {
                $rowNumber = $index + 2;
                $nis = trim((string) ($rawRow[$headerMap['nis']] ?? ''));
                $name = trim((string) ($rawRow[$headerMap['name']] ?? ''));
                $className = trim((string) ($rawRow[$headerMap['class_name']] ?? ''));
                $username = $headerMap['username'] !== null
                    ? trim((string) ($rawRow[$headerMap['username']] ?? ''))
                    : '';
                $genderRaw = $headerMap['gender'] !== null
                    ? trim((string) ($rawRow[$headerMap['gender']] ?? ''))
                    : '';

                $errors = [];

                if ($nis === '') {
                    $errors[] = 'NIS wajib diisi.';
                } elseif (mb_strlen($nis) < 3 || mb_strlen($nis) > 50 || ! preg_match('/^[A-Za-z0-9._-]+$/', $nis)) {
                    $errors[] = 'Format NIS tidak valid (3-50 karakter, hanya huruf, angka, titik, garis bawah, atau tanda hubung).';
                } else {
                    $nisKey = mb_strtolower($nis);
                    if (isset($seenNisInFile[$nisKey])) {
                        $errors[] = "NIS duplikat di dalam file (baris {$seenNisInFile[$nisKey]}).";
                    } else {
                        $seenNisInFile[$nisKey] = $rowNumber;
                    }

                    if (isset($existingNis[$nisKey])) {
                        $errors[] = 'NIS sudah terdaftar di sekolah ini.';
                    }
                }

                if ($name === '') {
                    $errors[] = 'Nama siswa wajib diisi.';
                } elseif (mb_strlen($name) > 150) {
                    $errors[] = 'Nama siswa maksimal 150 karakter.';
                }

                $schoolClassId = null;
                if ($className === '') {
                    $errors[] = 'Kelas wajib diisi.';
                } else {
                    /** @var SchoolClass|null $matchedClass */
                    $matchedClass = $classesByName->get(mb_strtolower($className));
                    if ($matchedClass === null) {
                        $errors[] = "Kelas \"{$className}\" tidak ditemukan di sekolah ini.";
                    } elseif (! $matchedClass->is_active) {
                        $errors[] = "Kelas \"{$className}\" tidak aktif.";
                    } else {
                        $schoolClassId = $matchedClass->id;
                    }
                }

                $resolvedEmail = $this->resolveStudentEmail($nis, $username);
                if ($username !== '' && str_contains($username, '@') && ! filter_var($username, FILTER_VALIDATE_EMAIL)) {
                    $errors[] = 'Format email/username tidak valid.';
                } elseif ($resolvedEmail !== null) {
                    if (isset($seenEmailsInFile[$resolvedEmail])) {
                        $errors[] = "Username/email duplikat di dalam file (baris {$seenEmailsInFile[$resolvedEmail]}).";
                    } else {
                        $seenEmailsInFile[$resolvedEmail] = $rowNumber;
                    }

                    if (isset($existingEmails[$resolvedEmail])) {
                        $errors[] = 'Username/email sudah digunakan oleh akun lain.';
                    }
                }

                $gender = $this->normalizeGender($genderRaw);
                if ($genderRaw !== '' && $gender === null) {
                    $errors[] = 'Jenis kelamin tidak valid (gunakan L atau P).';
                }

                $isValid = $errors === [];
                if ($isValid) {
                    $validCount++;
                } else {
                    $invalidCount++;
                }

                $evaluatedRows[] = [
                    'row_number' => $rowNumber,
                    'student_number' => $nis !== '' ? mb_substr($nis, 0, 50) : null,
                    'name' => $name !== '' ? mb_substr($name, 0, 150) : null,
                    'class_name' => $className !== '' ? mb_substr($className, 0, 100) : null,
                    'username' => $username !== '' ? mb_substr($username, 0, 100) : null,
                    'gender' => $gender,
                    'school_class_id' => $schoolClassId,
                    'status' => $isValid ? 'valid' : 'invalid',
                    'errors' => $errors === [] ? null : $errors,
                ];
            }

            return DB::transaction(function () use (
                $team,
                $actor,
                $file,
                $extension,
                $storedPath,
                $evaluatedRows,
                $validCount,
                $invalidCount,
            ): StudentImportBatch {
                $batch = StudentImportBatch::query()->create([
                    'team_id' => $team->id,
                    'uploaded_by' => $actor->id,
                    'filename' => mb_substr(basename($file->getClientOriginalName()), 0, 255),
                    'file_type' => $extension,
                    'storage_path' => $storedPath,
                    'status' => 'preview',
                    'total_rows' => count($evaluatedRows),
                    'valid_rows' => $validCount,
                    'invalid_rows' => $invalidCount,
                ]);

                $batch->rows()->createMany($evaluatedRows);

                return $batch->load('rows');
            });
        } catch (Throwable $exception) {
            Storage::disk('local')->delete($storedPath);
            throw $exception;
        }
    }

    public function confirm(Team $team, StudentImportBatch $batch): StudentImportBatch
    {
        $storagePathToDelete = null;

        $completedBatch = DB::transaction(function () use ($team, $batch, &$storagePathToDelete): StudentImportBatch {
            $lockedBatch = StudentImportBatch::query()
                ->where('team_id', $team->id)
                ->lockForUpdate()
                ->findOrFail($batch->id);

            abort_if($lockedBatch->status !== 'preview', 409, 'Batch import ini sudah diproses.');

            $storagePathToDelete = $lockedBatch->storage_path;
            $imported = 0;
            $skipped = 0;
            $failed = $lockedBatch->invalid_rows;

            $validRows = $lockedBatch->rows()
                ->where('status', 'valid')
                ->orderBy('row_number')
                ->get();

            foreach ($validRows as $row) {
                $nis = (string) $row->student_number;
                $email = $this->resolveStudentEmail($nis, (string) ($row->username ?? ''));

                if ($email === null) {
                    $row->update([
                        'status' => 'failed',
                        'errors' => ['Email akun siswa tidak dapat dibentuk dari data baris ini.'],
                    ]);
                    $failed++;

                    continue;
                }

                if (Student::withTrashed()
                    ->where('team_id', $team->id)
                    ->where('student_number', $nis)
                    ->exists()) {
                    $row->update([
                        'status' => 'skipped',
                        'errors' => ['NIS sudah terdaftar saat proses import dijalankan.'],
                    ]);
                    $skipped++;

                    continue;
                }

                if (User::query()->where('email', $email)->exists()) {
                    $row->update([
                        'status' => 'failed',
                        'errors' => ['Username/email akun sudah digunakan oleh akun lain.'],
                    ]);
                    $failed++;

                    continue;
                }

                try {
                    DB::transaction(function () use ($team, $row, $nis, $email): void {
                        $user = User::query()->create([
                            'name' => (string) $row->name,
                            'email' => $email,
                            'password' => $nis,
                        ]);

                        $user->forceFill([
                            'must_change_password' => true,
                            'current_team_id' => $team->id,
                        ])->save();

                        $team->memberships()->create([
                            'user_id' => $user->id,
                            'role' => TeamRole::Member,
                            'school_role' => SchoolRole::Student,
                        ]);

                        $student = Student::query()->create([
                            'team_id' => $team->id,
                            'school_class_id' => $row->school_class_id,
                            'user_id' => $user->id,
                            'student_number' => $nis,
                            'name' => (string) $row->name,
                            'gender' => $row->gender,
                            'is_active' => true,
                        ]);

                        $row->update([
                            'status' => 'imported',
                            'student_id' => $student->id,
                            'created_user_id' => $user->id,
                        ]);
                    });

                    $imported++;
                } catch (Throwable) {
                    $row->update([
                        'status' => 'failed',
                        'errors' => ['Gagal menyimpan profil siswa dan akun secara transaksional.'],
                    ]);
                    $failed++;
                }
            }

            $lockedBatch->update([
                'status' => 'completed',
                'storage_path' => null,
                'imported_count' => $imported,
                'skipped_count' => $skipped,
                'failed_count' => $failed,
                'confirmed_at' => now(),
                'completed_at' => now(),
            ]);

            return $lockedBatch->fresh('rows');
        });

        if (is_string($storagePathToDelete) && $storagePathToDelete !== '') {
            Storage::disk('local')->delete($storagePathToDelete);
        }

        return $completedBatch;
    }

    public function buildErrorReportCsv(StudentImportBatch $batch): string
    {
        $handle = fopen('php://temp', 'r+b');
        if ($handle === false) {
            return '';
        }

        fwrite($handle, "\xEF\xBB\xBF");
        fputcsv($handle, ['Baris', 'NIS', 'Nama', 'Kelas', 'Status', 'Alasan']);

        $errorRows = $batch->rows()
            ->whereIn('status', ['invalid', 'skipped', 'failed'])
            ->orderBy('row_number')
            ->get();

        foreach ($errorRows as $row) {
            /** @var StudentImportRow $row */
            $reasons = is_array($row->errors) ? implode(' | ', $row->errors) : '';
            fputcsv($handle, [
                $row->row_number,
                $row->student_number ?? '',
                $row->name ?? '',
                $row->class_name ?? '',
                $row->status,
                $reasons,
            ]);
        }

        rewind($handle);
        $content = stream_get_contents($handle);
        fclose($handle);

        return $content === false ? '' : $content;
    }

    /**
     * @param  list<string>  $headerRow
     * @return array{nis: int, name: int, class_name: int, username: int|null, gender: int|null}
     */
    private function mapHeaders(array $headerRow): array
    {
        $aliases = [
            'nis' => ['nis', 'nomor induk siswa', 'nomor induk', 'student number', 'student_number'],
            'name' => ['nama', 'nama siswa', 'nama lengkap', 'name', 'student name'],
            'class_name' => ['kelas', 'nama kelas', 'class', 'school class', 'rombel'],
            'username' => ['username', 'usn', 'email'],
            'gender' => ['jenis kelamin', 'jk', 'gender', 'kelamin', 'l/p'],
        ];

        $mapped = [
            'nis' => null,
            'name' => null,
            'class_name' => null,
            'username' => null,
            'gender' => null,
        ];

        foreach ($headerRow as $colIndex => $rawHeader) {
            $normalized = $this->normalizeHeader($rawHeader);
            if ($normalized === '') {
                continue;
            }

            foreach ($aliases as $field => $accepted) {
                if ($mapped[$field] === null && in_array($normalized, $accepted, true)) {
                    $mapped[$field] = $colIndex;
                }
            }
        }

        $missing = [];
        if ($mapped['nis'] === null) {
            $missing[] = 'NIS';
        }
        if ($mapped['name'] === null) {
            $missing[] = 'Nama';
        }
        if ($mapped['class_name'] === null) {
            $missing[] = 'Kelas';
        }

        if ($missing !== []) {
            throw ValidationException::withMessages([
                'file' => 'Header kolom wajib tidak ditemukan: '.implode(', ', $missing).'.',
            ]);
        }

        return $mapped;
    }

    private function normalizeHeader(string $header): string
    {
        $clean = mb_strtolower(trim($header));
        $clean = str_replace(['_', '-'], ' ', $clean);

        return preg_replace('/\s+/', ' ', $clean) ?? $clean;
    }

    private function resolveStudentEmail(string $nis, string $username): ?string
    {
        if ($username !== '') {
            $lower = mb_strtolower(trim($username));
            if (str_contains($lower, '@')) {
                return $lower;
            }

            $sanitized = Str::slug($lower, '.');

            return $sanitized !== '' ? "{$sanitized}@akun.hadir.invalid" : null;
        }

        if ($nis === '') {
            return null;
        }

        $sanitizedNis = mb_strtolower(preg_replace('/[^A-Za-z0-9._-]/', '', $nis) ?? '');

        return $sanitizedNis !== '' ? "siswa.{$sanitizedNis}@akun.hadir.invalid" : null;
    }

    private function normalizeGender(string $value): ?string
    {
        if ($value === '') {
            return null;
        }

        return match (mb_strtolower(trim($value))) {
            'l', 'laki-laki', 'laki laki', 'male', 'm' => 'L',
            'p', 'perempuan', 'female', 'f' => 'P',
            default => null,
        };
    }
}
