<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('project_candidate_stages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('recruiter_project_candidate_id')->constrained()->cascadeOnDelete();
            $table->string('stage', 30);
            $table->string('outcome', 20)->nullable();
            $table->date('occurred_on');
            $table->text('notes')->nullable();
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['recruiter_project_candidate_id', 'stage'], 'pcs_candidate_stage_unique');
            $table->index('stage', 'pcs_stage_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('project_candidate_stages');
    }
};
