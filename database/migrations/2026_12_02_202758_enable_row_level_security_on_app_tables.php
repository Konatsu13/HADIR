<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (DB::connection()->getDriverName() !== 'pgsql') {
            return;
        }

        foreach ($this->tables() as $table) {
            if (Schema::hasTable($table)) {
                DB::statement('ALTER TABLE public."'.$table.'" ENABLE ROW LEVEL SECURITY');
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (DB::connection()->getDriverName() !== 'pgsql') {
            return;
        }

        foreach ($this->tables() as $table) {
            if (Schema::hasTable($table)) {
                DB::statement('ALTER TABLE public."'.$table.'" DISABLE ROW LEVEL SECURITY');
            }
        }
    }

    /**
     * @return list<string>
     */
    private function tables(): array
    {
        return [
            'users',
            'password_reset_tokens',
            'sessions',
            'cache',
            'cache_locks',
            'jobs',
            'job_batches',
            'failed_jobs',
            'teams',
            'team_members',
            'team_invitations',
            'school_classes',
            'students',
            'class_teachers',
            'attendance_sessions',
            'attendance_records',
            'attendance_record_edits',
            'push_subscriptions',
        ];
    }
};
