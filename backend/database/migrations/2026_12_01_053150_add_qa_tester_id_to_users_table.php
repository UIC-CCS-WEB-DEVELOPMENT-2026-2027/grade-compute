<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Which QA tester an account belongs to, on the test site only
 * (spec/data-model.md §5). Always null in production.
 */
return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $column = $table->foreignId('qa_tester_id')->nullable()->after('privacy_notice_version');
            // SQLite (the tests' database) can only add a foreign key by rebuilding the
            // table, which would drop the checks on `role` and `status`. MySQL and TiDB
            // get the real key; QaTester clears the column itself on every database.
            if (Schema::getConnection()->getDriverName() !== 'sqlite') {
                $column->constrained('qa_testers')->nullOnDelete();
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (Schema::getConnection()->getDriverName() !== 'sqlite') {
                $table->dropForeign(['qa_tester_id']);
            }
            $table->dropColumn('qa_tester_id');
        });
    }
};
