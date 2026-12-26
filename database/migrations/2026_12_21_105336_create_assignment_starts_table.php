<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('assignments', function (Blueprint $table) {
            $table->unsignedSmallInteger('time_limit_minutes')->nullable()->after('due_at');
        });

        Schema::table('assignment_submissions', function (Blueprint $table) {
            $table->boolean('timed_out')->default(false)->after('submitted_at');
        });

        Schema::create('assignment_starts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('assignment_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
            $table->timestamp('started_at');
            $table->timestamps();

            $table->unique(['assignment_id', 'student_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('assignment_starts');

        Schema::table('assignment_submissions', function (Blueprint $table) {
            $table->dropColumn('timed_out');
        });

        Schema::table('assignments', function (Blueprint $table) {
            $table->dropColumn('time_limit_minutes');
        });
    }
};
