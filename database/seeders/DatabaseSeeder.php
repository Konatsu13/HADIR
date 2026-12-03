<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        if (
            app()->environment(['local', 'testing'])
            && filter_var(env('HADIR_SEED_INITIAL_ACCOUNTS', false), FILTER_VALIDATE_BOOLEAN)
        ) {
            $this->call(InitialStudentAccountsSeeder::class);
            $this->call(HadirXipplg4Seeder::class);
        }
    }
}
