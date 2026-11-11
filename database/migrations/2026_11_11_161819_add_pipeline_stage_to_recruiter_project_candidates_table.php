<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('recruiter_project_candidates', function (Blueprint $table) {
            $table->string('pipeline_stage', 30)->nullable()->index();
        });
    }

    public function down(): void
    {
        Schema::table('recruiter_project_candidates', function (Blueprint $table) {
            $table->dropIndex(['pipeline_stage']);
            $table->dropColumn('pipeline_stage');
        });
    }
};
