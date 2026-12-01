<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A rule's settings for every school level (spec/grading-rules.md §4, T-JM-63).
 * Null means today's behaviour.
 */
return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('computation_rules', function (Blueprint $table) {
            $table->json('settings')->nullable()->after('effective_multipliers');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('computation_rules', function (Blueprint $table) {
            $table->dropColumn('settings');
        });
    }
};
