<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('team_members', function (Blueprint $table): void {
            $table->boolean('is_active')->default(true);
        });

        Schema::table('attendance_sessions', function (Blueprint $table): void {
            $table->string('session_type', 20)->default('arrival');
            $table->foreignId('schedule_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('academic_year_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('semester_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('subject_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamp('closed_at')->nullable();

            $table->index(['team_id', 'session_type', 'starts_at']);
            $table->index('schedule_id');
        });
    }

    public function down(): void
    {
        Schema::table('attendance_sessions', function (Blueprint $table): void {
            $table->dropIndex(['team_id', 'session_type', 'starts_at']);
            $table->dropIndex(['schedule_id']);
            $table->dropConstrainedForeignId('schedule_id');
            $table->dropConstrainedForeignId('academic_year_id');
            $table->dropConstrainedForeignId('semester_id');
            $table->dropConstrainedForeignId('subject_id');
            $table->dropColumn(['session_type', 'closed_at']);
        });

        Schema::table('team_members', function (Blueprint $table): void {
            $table->dropColumn('is_active');
        });
    }
};
