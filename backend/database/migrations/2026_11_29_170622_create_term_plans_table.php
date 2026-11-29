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
        Schema::create('term_plans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('enrolment_id')->constrained()->cascadeOnDelete();
            $table->enum('term', ['prelim', 'midterm', 'finals']);
            $table->decimal('desired_final_grade', 5, 2)->nullable();
            $table->decimal('sandbox_desired_final_grade', 5, 2)->nullable();
            $table->json('criteria')->nullable();
            $table->json('draft_scores')->nullable();
            $table->timestamps();

            $table->unique(['enrolment_id', 'term']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('term_plans');
    }
};
