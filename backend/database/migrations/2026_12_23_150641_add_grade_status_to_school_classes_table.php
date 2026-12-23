<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Where a professor's class is with its final grades (spec/roles/professor.md
     * §15, T-JM-120). Every class so far is still entering scores.
     */
    public function up(): void
    {
        Schema::table('school_classes', function (Blueprint $table) {
            $table->enum('grade_status', ['entering', 'under_review', 'finalized'])->default('entering');
            $table->timestamp('released_at')->nullable();
            $table->date('review_until')->nullable();
            $table->timestamp('finalized_at')->nullable();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('school_classes', function (Blueprint $table) {
            $table->dropColumn(['grade_status', 'released_at', 'review_until', 'finalized_at']);
        });
    }
};
