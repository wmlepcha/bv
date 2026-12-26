<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('test_scores', function (Blueprint $table) {
            $table->id();
            $table->foreignId('test_score_sheet_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
            $table->decimal('horen', 3, 1)->nullable();
            $table->decimal('lesen', 3, 1)->nullable();
            $table->decimal('schreiben', 3, 1)->nullable();
            $table->decimal('sprechen', 3, 1)->nullable();
            $table->text('trainer_remarks')->nullable();
            $table->timestamps();

            $table->unique(['test_score_sheet_id', 'student_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('test_scores');
    }
};
