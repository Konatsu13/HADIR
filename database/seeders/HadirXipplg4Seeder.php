<?php

namespace Database\Seeders;

use App\Enums\SchoolRole;
use App\Enums\TeamRole;
use App\Models\AcademicYear;
use App\Models\Schedule;
use App\Models\SchoolClass;
use App\Models\Semester;
use App\Models\Subject;
use App\Models\Team;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

class HadirXipplg4Seeder extends Seeder
{
    /**
     * @return array<string, string>
     */
    private function teachers(): array
    {
        return [
            'Fendi Riawan' => 'basis.data',
            'Hj Siti Mufsohah Muhimmati' => 'pai',
            'Firda Ayu Nirmala' => 'pbt',
            'Novi Lailatul Faizah' => 'dasar.pplg',
            'Andhang Jaka' => 'bahasa.jawa',
            'Faizal Anggriawan' => 'pjok',
            'Prasetyo Adi Wibowo' => 'bahasa.indonesia',
            'Tutut Destria Eliana' => 'kik',
            'Anisa Rizqi Utami' => 'bk',
            'Nina Wijiati' => 'sejarah',
            'Reza Aditya Permana' => 'kik.reza',
            'Imelda Alfiana Palupi Dewi' => 'mobile',
            'Shinta Pertiwi' => 'pancasila',
            'Agustiana Dwi Nurcahyani' => 'matematika',
            'Okky' => 'bahasa.inggris',
        ];
    }

    public function run(): void
    {
        DB::transaction(function (): void {
            $team = Team::query()->firstOrCreate(
                ['slug' => 'smk-telkom-purwokerto'],
                ['name' => 'SMK Telkom Purwokerto', 'is_personal' => false],
            );

            $admin = User::query()->where('email', 'admin')->first();

            $teacherCredentials = [];
            $teacherUsers = [];

            foreach ($this->teachers() as $name => $key) {
                $email = Str::slug($name, '.').'@guru.hadir.invalid';
                $teacher = User::query()->where('email', $email)->first();

                if (! $teacher) {
                    $temporaryPassword = bin2hex(random_bytes(10));
                    $teacher = User::query()->create([
                        'name' => $name,
                        'email' => $email,
                        'password' => $temporaryPassword,
                    ]);
                    $teacher->forceFill(['must_change_password' => true])->save();
                    $teacherCredentials[$name] = $temporaryPassword;
                }

                $team->memberships()->updateOrCreate(
                    ['user_id' => $teacher->id],
                    [
                        'role' => TeamRole::Member,
                        'school_role' => SchoolRole::Teacher,
                        'is_active' => true,
                    ],
                );

                $teacher->update(['current_team_id' => $team->id]);
                $teacherUsers[$name] = $teacher;
            }

            $admin ??= $team->owner();
            abort_if($admin === null, 500, 'Akun Admin HADIR belum tersedia.');

            $schoolClass = SchoolClass::query()->updateOrCreate(
                ['team_id' => $team->id, 'name' => 'XI PPLG 4'],
                [
                    'grade' => 'XI',
                    'homeroom_teacher_id' => $teacherUsers['Firda Ayu Nirmala']->id,
                    'is_active' => true,
                ],
            );
            $schoolClass->teachers()->sync(array_map(
                fn (User $teacher): int => $teacher->id,
                array_values($teacherUsers),
            ));

            $academicYear = AcademicYear::query()->updateOrCreate(
                ['team_id' => $team->id, 'name' => '2026/2027'],
                [
                    'starts_on' => '2026-07-13',
                    'ends_on' => '2027-06-30',
                    'is_active' => true,
                ],
            );
            AcademicYear::query()->where('team_id', $team->id)
                ->whereKeyNot($academicYear->id)
                ->update(['is_active' => false]);

            $semester = Semester::query()->updateOrCreate(
                [
                    'team_id' => $team->id,
                    'academic_year_id' => $academicYear->id,
                    'number' => 1,
                ],
                [
                    'name' => 'Ganjil',
                    'starts_on' => '2026-07-13',
                    'ends_on' => '2026-12-19',
                    'is_active' => true,
                ],
            );
            Semester::query()->where('team_id', $team->id)
                ->whereKeyNot($semester->id)
                ->update(['is_active' => false]);

            $subjectNames = [
                'Apel / Upacara',
                'Istirahat',
                'Mapel Pilihan',
                'Basis Data',
                '5R',
                'Tadarus',
                'Pendidikan Agama Islam',
                'Pemrograman Berbasis Teks',
                'Dasar Dasar PPLG',
                'Kokurikuler',
                'Bahasa Jawa',
                'Pendidikan Jasmani',
                'Bahasa Indonesia',
                'Kreativitas, Inovasi, dan Kewirausahaan',
                'Bimbingan Konseling',
                'Sejarah',
                'Pemrograman Berbasis Mobile',
                'Ekskul Prestasi atau Ekskul Sentra',
                'Pendidikan Pancasila',
                'Matematika',
                'Bahasa Inggris',
            ];

            $subjects = [];
            foreach ($subjectNames as $index => $name) {
                $code = $this->subjectCode($name, $index);
                $subjects[$name] = Subject::query()->updateOrCreate(
                    ['team_id' => $team->id, 'code' => $code],
                    ['name' => $name, 'is_active' => true],
                );
            }

            Schedule::query()->where('team_id', $team->id)->forceDelete();

            $entries = [
                [1, '06:30', '07:45', 'Apel / Upacara', null],
                [1, '07:45', '08:00', 'Istirahat', null],
                [1, '08:00', '11:40', 'Mapel Pilihan', null],
                [1, '11:40', '12:20', 'Basis Data', 'Fendi Riawan'],
                [1, '12:20', '13:20', 'Istirahat', null],
                [1, '13:20', '14:00', 'Basis Data', 'Fendi Riawan'],
                [1, '14:00', '14:40', 'Basis Data', 'Fendi Riawan'],
                [1, '14:40', '15:20', 'Basis Data', 'Fendi Riawan'],
                [1, '15:20', '16:00', '5R', null],
                [2, '07:00', '07:10', 'Tadarus', null],
                [2, '07:10', '07:50', 'Pendidikan Agama Islam', 'Hj Siti Mufsohah Muhimmati'],
                [2, '07:50', '08:30', 'Pendidikan Agama Islam', 'Hj Siti Mufsohah Muhimmati'],
                [2, '08:30', '09:00', 'Istirahat', null],
                [2, '09:00', '09:40', 'Pendidikan Agama Islam', 'Hj Siti Mufsohah Muhimmati'],
                [2, '09:40', '10:20', 'Pemrograman Berbasis Teks', 'Firda Ayu Nirmala'],
                [2, '10:20', '11:00', 'Pemrograman Berbasis Teks', 'Firda Ayu Nirmala'],
                [2, '11:00', '11:40', 'Pemrograman Berbasis Teks', 'Firda Ayu Nirmala'],
                [2, '11:40', '12:20', 'Pemrograman Berbasis Teks', 'Firda Ayu Nirmala'],
                [2, '12:20', '13:20', 'Istirahat', null],
                [2, '13:20', '14:00', 'Dasar Dasar PPLG', 'Novi Lailatul Faizah'],
                [2, '14:00', '14:40', 'Dasar Dasar PPLG', 'Novi Lailatul Faizah'],
                [2, '14:40', '15:20', 'Dasar Dasar PPLG', 'Novi Lailatul Faizah'],
                [2, '15:20', '16:00', 'Dasar Dasar PPLG', 'Novi Lailatul Faizah'],
                [3, '07:00', '07:10', 'Tadarus', null],
                [3, '07:10', '07:50', 'Kokurikuler', null],
                [3, '07:50', '08:20', 'Istirahat', null],
                [3, '08:20', '09:00', 'Bahasa Jawa', 'Andhang Jaka'],
                [3, '09:00', '09:40', 'Bahasa Jawa', 'Andhang Jaka'],
                [3, '09:40', '10:20', 'Pendidikan Jasmani', 'Faizal Anggriawan'],
                [3, '10:20', '11:00', 'Pendidikan Jasmani', 'Faizal Anggriawan'],
                [3, '11:00', '11:40', 'Bahasa Indonesia', 'Prasetyo Adi Wibowo'],
                [3, '11:40', '12:20', 'Bahasa Indonesia', 'Prasetyo Adi Wibowo'],
                [3, '12:20', '13:20', 'Istirahat', null],
                [3, '13:20', '14:00', 'Bahasa Indonesia', 'Prasetyo Adi Wibowo'],
                [3, '14:00', '14:40', 'Kreativitas, Inovasi, dan Kewirausahaan', 'Tutut Destria Eliana'],
                [3, '14:40', '15:20', 'Kreativitas, Inovasi, dan Kewirausahaan', 'Tutut Destria Eliana'],
                [3, '15:20', '16:00', 'Kreativitas, Inovasi, dan Kewirausahaan', 'Tutut Destria Eliana'],
                [4, '07:00', '07:10', 'Tadarus', null],
                [4, '07:10', '07:50', 'Bimbingan Konseling', 'Anisa Rizqi Utami'],
                [4, '07:50', '08:30', 'Bimbingan Konseling', 'Anisa Rizqi Utami'],
                [4, '08:30', '09:00', 'Istirahat', null],
                [4, '09:00', '09:40', 'Sejarah', 'Nina Wijiati'],
                [4, '09:40', '10:20', 'Sejarah', 'Nina Wijiati'],
                [4, '10:20', '11:00', 'Kreativitas, Inovasi, dan Kewirausahaan', 'Reza Aditya Permana'],
                [4, '11:00', '11:40', 'Kreativitas, Inovasi, dan Kewirausahaan', 'Reza Aditya Permana'],
                [4, '11:40', '12:20', 'Pemrograman Berbasis Mobile', 'Imelda Alfiana Palupi Dewi'],
                [4, '12:20', '13:20', 'Istirahat', null],
                [4, '13:20', '14:00', 'Pemrograman Berbasis Mobile', 'Imelda Alfiana Palupi Dewi'],
                [4, '14:00', '14:40', 'Pemrograman Berbasis Mobile', 'Imelda Alfiana Palupi Dewi'],
                [4, '14:40', '15:20', 'Pemrograman Berbasis Mobile', 'Imelda Alfiana Palupi Dewi'],
                [4, '15:20', '16:00', 'Ekskul Prestasi atau Ekskul Sentra', null],
                [5, '07:00', '07:10', 'Tadarus', null],
                [5, '07:10', '08:00', 'Kokurikuler', null],
                [5, '08:00', '08:10', 'Istirahat', null],
                [5, '08:10', '08:50', 'Pendidikan Pancasila', 'Shinta Pertiwi'],
                [5, '08:50', '09:30', 'Pendidikan Pancasila', 'Shinta Pertiwi'],
                [5, '09:30', '10:10', 'Matematika', 'Agustiana Dwi Nurcahyani'],
                [5, '10:10', '10:50', 'Matematika', 'Agustiana Dwi Nurcahyani'],
                [5, '10:50', '11:30', 'Matematika', 'Agustiana Dwi Nurcahyani'],
                [5, '11:30', '12:50', 'Istirahat', null],
                [5, '12:50', '13:30', 'Bahasa Inggris', 'Okky'],
                [5, '13:30', '14:10', 'Bahasa Inggris', 'Okky'],
                [5, '14:10', '14:50', 'Bahasa Inggris', 'Okky'],
                [5, '14:50', '15:30', 'Bahasa Inggris', 'Okky'],
            ];

            foreach ($entries as [$day, $start, $end, $subjectName, $teacherName]) {
                Schedule::query()->create([
                    'team_id' => $team->id,
                    'academic_year_id' => $academicYear->id,
                    'semester_id' => $semester->id,
                    'school_class_id' => $schoolClass->id,
                    'subject_id' => $subjects[$subjectName]->id,
                    'teacher_id' => $teacherName === null ? $admin->id : $teacherUsers[$teacherName]->id,
                    'day_of_week' => $day,
                    'start_time' => $start,
                    'end_time' => $end,
                    'is_active' => true,
                ]);
            }

            if ($teacherCredentials !== []) {
                $this->storeTeacherCredentials($teacherCredentials);
            }
        });
    }

    private function subjectCode(string $name, int $index): string
    {
        $code = strtoupper(Str::slug($name, '-'));

        return Str::limit($code, 20, '').'-'.$index;
    }

    /**
     * @param  array<string, string>  $credentials
     */
    private function storeTeacherCredentials(array $credentials): void
    {
        $csv = fopen('php://temp', 'r+');
        if ($csv === false) {
            throw new RuntimeException('Tidak dapat menyiapkan berkas kredensial guru.');
        }

        fputcsv($csv, ['name', 'email', 'temporary_password']);
        foreach ($credentials as $name => $password) {
            fputcsv($csv, [$name, Str::slug($name, '.').'@guru.hadir.invalid', $password]);
        }

        rewind($csv);
        $contents = stream_get_contents($csv);
        fclose($csv);

        if ($contents === false) {
            throw new RuntimeException('Tidak dapat membaca berkas kredensial guru.');
        }

        $path = 'guru-onboarding-credentials-'.now()->format('Ymd-His').'.csv';
        if (! Storage::disk('local')->put($path, $contents)) {
            throw new RuntimeException('Tidak dapat menyimpan berkas kredensial guru.');
        }
    }
}
