<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Each session is on one term's sheet of the class record (spec/roles/professor.md
 * §10, T-JM-87). Sessions made before it go on the class's first term: every
 * class's grading periods start with the `prelim` key (§8), so that is the
 * column's default.
 */
return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('class_sessions', function (Blueprint $table) {
            $table->enum('term', ['prelim', 'midterm', 'finals'])->default('prelim')->after('school_class_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('class_sessions', function (Blueprint $table) {
            $table->dropColumn('term');
        });
    }
};
