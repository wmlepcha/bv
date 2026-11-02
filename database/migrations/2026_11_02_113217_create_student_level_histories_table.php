<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('student_level_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('level', 2);
            $table->string('source', 10)->default('bv');
            $table->foreignId('batch_id')->nullable()->constrained()->nullOnDelete();
            $table->date('started_on')->nullable();
            $table->date('completed_on')->nullable();
            $table->text('notes')->nullable();
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['user_id', 'level']);
        });

        DB::table('batch_enrollments')
            ->join('batches', 'batches.id', '=', 'batch_enrollments.batch_id')
            ->select('batch_enrollments.student_id', 'batch_enrollments.batch_id', 'batch_enrollments.created_at', 'batches.level')
            ->orderBy('batch_enrollments.id')
            ->each(function (object $row): void {
                DB::table('student_level_histories')->insertOrIgnore([
                    'user_id' => $row->student_id,
                    'level' => $row->level,
                    'source' => 'bv',
                    'batch_id' => $row->batch_id,
                    'started_on' => substr((string) $row->created_at, 0, 10) ?: null,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            });
    }

    public function down(): void
    {
        Schema::dropIfExists('student_level_histories');
    }
};
