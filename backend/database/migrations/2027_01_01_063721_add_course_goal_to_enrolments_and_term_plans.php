<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The final grade the student wants for a course, the sandbox targets that
     * follow it, and what the last final term did to each target
     * (spec/data-model.md §5, F2a and F9, T-JM-214).
     */
    public function up(): void
    {
        Schema::table('enrolments', function (Blueprint $table) {
            $table->decimal('course_goal', 5, 2)->nullable()->after('desired_final_grade');
        });
        Schema::table('term_plans', function (Blueprint $table) {
            $table->boolean('follows_goal')->default(false)->after('sandbox_desired_final_grade');
            $table->json('goal_change')->nullable()->after('follows_goal');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('term_plans', function (Blueprint $table) {
            $table->dropColumn(['follows_goal', 'goal_change']);
        });
        Schema::table('enrolments', function (Blueprint $table) {
            $table->dropColumn('course_goal');
        });
    }
};
