<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The student number a parent typed with the guardian details, which is all they
     * see of the request until the student agrees (spec/data-model.md §5, T-JM-169).
     * Null on a request from before it, and on a link made with a code.
     */
    public function up(): void
    {
        Schema::table('parent_links', function (Blueprint $table) {
            $table->string('typed_student_number', 30)->nullable()->after('method');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('parent_links', function (Blueprint $table) {
            $table->dropColumn('typed_student_number');
        });
    }
};
