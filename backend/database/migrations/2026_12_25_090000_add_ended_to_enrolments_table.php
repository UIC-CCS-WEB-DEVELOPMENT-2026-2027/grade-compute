<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * When a student stopped being in a professor's class, and who ended it
     * (spec/data-model.md §5, T-JM-161). Both are null while they are in it.
     */
    public function up(): void
    {
        Schema::table('enrolments', function (Blueprint $table) {
            $table->timestamp('ended_at')->nullable();
            $table->string('ended_by', 10)->nullable();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('enrolments', function (Blueprint $table) {
            $table->dropColumn(['ended_at', 'ended_by']);
        });
    }
};
