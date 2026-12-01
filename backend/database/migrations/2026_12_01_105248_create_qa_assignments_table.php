<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A QA tester's progress: each task they asked for, whether they finished or
 * skipped it, whether they used the steps, and their feedback (F25,
 * spec/data-model.md §5). Test site only; empty in production.
 */
return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('qa_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('qa_tester_id')->constrained()->cascadeOnDelete();
            $table->foreignId('qa_task_id')->constrained()->cascadeOnDelete();
            $table->enum('status', ['open', 'done', 'skipped']);
            $table->timestamp('steps_shown_at')->nullable();
            $table->string('feedback', 2000)->nullable();
            $table->timestamp('finished_at')->nullable();
            $table->timestamps();

            $table->unique(['qa_tester_id', 'qa_task_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('qa_assignments');
    }
};
