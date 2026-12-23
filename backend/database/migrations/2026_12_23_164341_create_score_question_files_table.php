<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A question's evidence, one file per row (spec/data-model.md §5, F28,
     * T-JM-123). `content` is a data URL, as `profiles.photo` is.
     */
    public function up(): void
    {
        Schema::create('score_question_files', function (Blueprint $table) {
            $table->id();
            $table->foreignId('score_question_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('type', 50);
            $table->unsignedInteger('size');
            $table->mediumText('content');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('score_question_files');
    }
};
