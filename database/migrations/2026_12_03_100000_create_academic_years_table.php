<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('academic_years', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('team_id')->constrained()->cascadeOnDelete();
            $table->string('name', 60);
            $table->date('starts_on');
            $table->date('ends_on');
            $table->boolean('is_active')->default(false);
            $table->timestamps();
            $table->softDeletes();

            $table->index(['team_id', 'is_active']);
        });

        DB::statement('CREATE UNIQUE INDEX academic_years_team_name_unique ON academic_years (team_id, name) WHERE deleted_at IS NULL');

        if (DB::connection()->getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE public."academic_years" ENABLE ROW LEVEL SECURITY');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('academic_years');
    }
};
