<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Tells a professor that a student of the class deleted their account
     * (spec/data-model.md §5, T-JM-161). Nothing says whose it was.
     */
    public function up(): void
    {
        Schema::create('deleted_student_accounts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_class_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('deleted_student_accounts');
    }
};
