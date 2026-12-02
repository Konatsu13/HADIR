<?php

namespace Database\Seeders;

use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\Team;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

class InitialStudentAccountsSeeder extends Seeder
{
    /**
     * @var list<array{student_number: string, name: string, gender: string}>
     */
    private array $students = [
        ['student_number' => '541251004', 'name' => 'ACHMAD FANANI', 'gender' => 'L'],
        ['student_number' => '541251013', 'name' => 'AFRIN SHABRIA FSHAL', 'gender' => 'P'],
        ['student_number' => '541251040', 'name' => 'ANABELLA EARLINE ANDIWA', 'gender' => 'P'],
        ['student_number' => '541251041', 'name' => 'ANANDA YOSI MARSANIA', 'gender' => 'P'],
        ['student_number' => '541251047', 'name' => 'ANNISA AZALIA ZAIN', 'gender' => 'P'],
        ['student_number' => '541251058', 'name' => 'AUFA ABDURRAHMAN', 'gender' => 'L'],
        ['student_number' => '541251062', 'name' => 'AVILA SAVERO IMAN', 'gender' => 'L'],
        ['student_number' => '541251077', 'name' => 'CRESENDO ASSYABANI DARMAWAN', 'gender' => 'L'],
        ['student_number' => '541251097', 'name' => 'EZAR NIRBANA', 'gender' => 'L'],
        ['student_number' => '541251106', 'name' => 'FAL AL RAUF ALVARO WARADANA', 'gender' => 'L'],
        ['student_number' => '541251107', 'name' => 'FARIS KELAN AKBAR NUGROHO', 'gender' => 'L'],
        ['student_number' => '541251108', 'name' => 'FATHAN ATHAYA DIMYATI', 'gender' => 'L'],
        ['student_number' => '541251126', 'name' => 'GRISELDA FELIXIA SANTOSO', 'gender' => 'P'],
        ['student_number' => '541251127', 'name' => 'HAFIZH ADITYA', 'gender' => 'L'],
        ['student_number' => '541251141', 'name' => "HUGA FAYYADH ARFA'", 'gender' => 'L'],
        ['student_number' => '541251185', 'name' => 'MOHAMAD IRGI', 'gender' => 'L'],
        ['student_number' => '541251196', 'name' => 'MUHAMMAD GHAZY PUTRA FEBRIAN', 'gender' => 'L'],
        ['student_number' => '541251197', 'name' => 'MUHAMMAD HANIF RENDRAKA UTOMO', 'gender' => 'L'],
        ['student_number' => '541251216', 'name' => 'NAUFAL AZKA ILHAMI', 'gender' => 'L'],
        ['student_number' => '541251217', 'name' => 'NAUFAL MIRZA NUGRAHA', 'gender' => 'L'],
        ['student_number' => '541251240', 'name' => 'RADITHYA AGUN PRATAMA', 'gender' => 'L'],
        ['student_number' => '541251248', 'name' => 'RAFASYAH JAVAS NARARYA', 'gender' => 'L'],
        ['student_number' => '541251250', 'name' => 'RAFFAEL REYNDRA SETIAWAN', 'gender' => 'L'],
        ['student_number' => '541251254', 'name' => 'RAFIKA KHOERUNNISA', 'gender' => 'P'],
        ['student_number' => '541251276', 'name' => 'SEKAR AYU WIJAYA KUSUMA WARDANI', 'gender' => 'P'],
        ['student_number' => '541251277', 'name' => 'SHASKIA AYU AURELLIA', 'gender' => 'P'],
        ['student_number' => '541251286', 'name' => 'TANIA NURILIA ADINDA', 'gender' => 'P'],
        ['student_number' => '541251292', 'name' => 'VADEL RASENDRIYA SYAKIEB', 'gender' => 'L'],
        ['student_number' => '541251302', 'name' => 'WISHAGF GHAIZKA LILIANT', 'gender' => 'L'],
    ];

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        DB::transaction(function (): void {
            $team = Team::query()->firstOrCreate(
                ['slug' => 'smk-telkom-purwokerto'],
                ['name' => 'SMK Telkom Purwokerto', 'is_personal' => false],
            );

            $schoolClass = SchoolClass::query()->firstOrCreate(
                ['team_id' => $team->id, 'name' => 'XI PPLG 4'],
                ['grade' => 'XI', 'is_active' => true],
            );

            $credentials = [];

            foreach ($this->students as $studentData) {
                $student = Student::withTrashed()->firstOrNew([
                    'team_id' => $team->id,
                    'student_number' => $studentData['student_number'],
                ]);

                $user = $student->user;
                $email = "siswa.{$studentData['student_number']}@akun.hadir.invalid";

                if (! $user) {
                    $user = User::query()->where('email', $email)->first();
                }

                if (! $user) {
                    $temporaryPassword = bin2hex(random_bytes(12));
                    $user = User::query()->create([
                        'name' => $studentData['name'],
                        'email' => $email,
                        'password' => $temporaryPassword,
                    ]);
                    $user->forceFill(['must_change_password' => true])->save();

                    $credentials[] = [
                        'student_number' => $studentData['student_number'],
                        'temporary_password' => $temporaryPassword,
                    ];
                }

                $user->forceFill(['name' => $studentData['name']])->save();

                if ($student->trashed()) {
                    $student->restore();
                }

                $student->fill([
                    'school_class_id' => $schoolClass->id,
                    'name' => $studentData['name'],
                    'gender' => $studentData['gender'],
                    'is_active' => true,
                ]);
                $student->user()->associate($user);
                $student->save();
            }

            if ($credentials !== []) {
                $this->storeTemporaryCredentials($credentials);
            }
        });
    }

    /**
     * @param  list<array{student_number: string, temporary_password: string}>  $credentials
     */
    private function storeTemporaryCredentials(array $credentials): void
    {
        $csv = fopen('php://temp', 'r+');

        if ($csv === false) {
            throw new RuntimeException('Tidak dapat menyiapkan berkas kredensial awal.');
        }

        fputcsv($csv, ['nis', 'temporary_password']);

        foreach ($credentials as $credential) {
            fputcsv($csv, [$credential['student_number'], $credential['temporary_password']]);
        }

        rewind($csv);
        $contents = stream_get_contents($csv);
        fclose($csv);

        if ($contents === false) {
            throw new RuntimeException('Tidak dapat membaca berkas kredensial awal.');
        }

        $path = 'student-onboarding-credentials-'.now()->format('Ymd-His').'.csv';

        if (! Storage::disk('local')->put($path, $contents)) {
            throw new RuntimeException('Tidak dapat menyimpan berkas kredensial awal ke penyimpanan privat.');
        }
    }
}
