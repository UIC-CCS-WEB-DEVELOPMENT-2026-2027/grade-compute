<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A student's question about one score (spec/data-model.md §5, F28, T-JM-123).
     */
    public function up(): void
    {
        Schema::create('score_questions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('task_id')->constrained()->cascadeOnDelete();
            $table->foreignId('enrolment_id')->constrained()->cascadeOnDelete();
            $table->string('details', 1000);
            $table->unsignedInteger('included_score')->nullable();
            $table->timestamp('acknowledged_at')->nullable();
            $table->string('reply', 1000)->nullable();
            $table->timestamp('replied_at')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('score_questions');
    }
};
