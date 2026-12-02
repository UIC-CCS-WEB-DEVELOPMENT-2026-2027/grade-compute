<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * QA tasks done in parts by the tester's accounts, and tasks that open only the
 * day after the tester finished the one before (T-JM-58, docs/qa/README.md).
 */
return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('qa_tasks', function (Blueprint $table) {
            $table->json('parts')->nullable()->after('steps');
            $table->boolean('opens_next_day')->default(false)->after('checkpoint');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('qa_tasks', function (Blueprint $table) {
            $table->dropColumn(['parts', 'opens_next_day']);
        });
    }
};
