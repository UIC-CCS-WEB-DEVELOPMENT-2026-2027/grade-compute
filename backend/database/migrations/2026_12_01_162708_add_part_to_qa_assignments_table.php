<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The part of a task in parts that the tester is on (T-JM-58, F25).
 */
return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('qa_assignments', function (Blueprint $table) {
            $table->unsignedTinyInteger('part')->default(1)->after('status');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('qa_assignments', function (Blueprint $table) {
            $table->dropColumn('part');
        });
    }
};
