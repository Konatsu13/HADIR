<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('team_members', function (Blueprint $table): void {
            $table->string('school_role')->nullable()->index();
        });

        DB::table('team_members')
            ->whereIn('role', ['owner', 'admin'])
            ->update(['school_role' => 'admin']);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('team_members', function (Blueprint $table): void {
            $table->dropIndex(['school_role']);
            $table->dropColumn('school_role');
        });
    }
};
