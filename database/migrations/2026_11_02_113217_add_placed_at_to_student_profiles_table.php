<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('student_profiles', function (Blueprint $table) {
            $table->timestamp('placed_at')->nullable()->after('placement_status');
        });

        DB::table('student_profiles')->where('placement_status', 'hired')->update(['placed_at' => DB::raw('updated_at')]);
    }

    public function down(): void
    {
        Schema::table('student_profiles', function (Blueprint $table) {
            $table->dropColumn('placed_at');
        });
    }
};
