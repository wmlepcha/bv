<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('lesson_plan_entries', function (Blueprint $table) {
            $table->id();
            // A null batch means a row the trainer saved in their own library for reuse.
            $table->foreignId('batch_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('created_by')->constrained('users')->cascadeOnDelete();
            $table->text('chapter_details');
            $table->string('planned_dates')->nullable();
            $table->text('methodology')->nullable();
            $table->string('completion_status')->nullable();
            $table->text('trainer_notes')->nullable();
            $table->text('manager_remarks')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();

            $table->index(['batch_id', 'sort_order']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('lesson_plan_entries');
    }
};
