<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('tasks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_class_id')->constrained()->cascadeOnDelete();
            $table->foreignId('enrolment_id')->nullable()->constrained()->cascadeOnDelete();
            $table->enum('term', ['prelim', 'midterm', 'finals']);
            $table->string('criterion_key', 60);
            $table->unsignedSmallInteger('sequence_number')->nullable();
            $table->string('title', 100);
            $table->string('description', 255)->nullable();
            $table->unsignedInteger('max_score');
            $table->foreignId('created_by')->constrained('users')->cascadeOnDelete();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('tasks');
    }
};
