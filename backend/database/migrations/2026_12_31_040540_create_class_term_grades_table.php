<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Where each term of a class is with its grades (spec/data-model.md §5,
     * T-JM-209). No row means the term is still entering scores.
     */
    public function up(): void
    {
        Schema::create('class_term_grades', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_class_id')->constrained()->cascadeOnDelete();
            $table->enum('term', ['prelim', 'midterm', 'finals']);
            $table->enum('status', ['entering', 'under_review', 'finalized'])->default('entering');
            $table->timestamp('released_at')->nullable();
            $table->date('review_until')->nullable();
            $table->timestamp('finalized_at')->nullable();
            $table->timestamps();
            $table->unique(['school_class_id', 'term']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('class_term_grades');
    }
};
