<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A class's settings (spec/roles/professor.md §8, §9, T-JM-68): its grading
 * periods, its school level, and its course outcomes.
 */
return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('school_classes', function (Blueprint $table) {
            $table->string('grading_periods', 30)->default('prelim-midterm-finals')->after('units');
            $table->string('school_level', 20)->nullable()->after('grading_periods');
            $table->json('course_outcomes')->nullable()->after('school_level');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('school_classes', function (Blueprint $table) {
            $table->dropColumn(['grading_periods', 'school_level', 'course_outcomes']);
        });
    }
};
