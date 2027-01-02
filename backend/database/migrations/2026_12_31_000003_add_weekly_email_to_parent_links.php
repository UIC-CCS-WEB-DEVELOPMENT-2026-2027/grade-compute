<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The weekly email about new scores (spec/data-model.md §5, spec/roles/parent.md §8,
     * T-JM-196): when the student agreed to it, null for a link from before it, whose
     * student only agreed to the portal; their choice while a code waits to be used; and
     * when the parent last got one.
     */
    public function up(): void
    {
        Schema::table('parent_links', function (Blueprint $table) {
            $table->timestamp('weekly_email_agreed_at')->nullable();
        });
        Schema::table('parent_link_codes', function (Blueprint $table) {
            $table->boolean('weekly_email')->default(false);
        });
        Schema::table('profiles', function (Blueprint $table) {
            $table->timestamp('grades_emailed_at')->nullable();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('profiles', function (Blueprint $table) {
            $table->dropColumn('grades_emailed_at');
        });
        Schema::table('parent_link_codes', function (Blueprint $table) {
            $table->dropColumn('weekly_email');
        });
        Schema::table('parent_links', function (Blueprint $table) {
            $table->dropColumn('weekly_email_agreed_at');
        });
    }
};
