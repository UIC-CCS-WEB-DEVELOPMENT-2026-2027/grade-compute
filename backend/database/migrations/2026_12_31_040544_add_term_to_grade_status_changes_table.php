<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The term a move was made for (spec/data-model.md §5, T-JM-209). Null means
     * the whole class, as every move before this one was.
     */
    public function up(): void
    {
        Schema::table('grade_status_changes', function (Blueprint $table) {
            $table->enum('term', ['prelim', 'midterm', 'finals'])->nullable();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('grade_status_changes', function (Blueprint $table) {
            $table->dropColumn('term');
        });
    }
};
