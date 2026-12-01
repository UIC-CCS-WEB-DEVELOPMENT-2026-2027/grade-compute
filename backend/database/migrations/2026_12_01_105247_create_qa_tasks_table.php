<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The QA task list, loaded from docs/qa/TASKS.md by qa:tasks-load (F25,
 * spec/data-model.md §5). Test site only; empty in production.
 */
return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('qa_tasks', function (Blueprint $table) {
            $table->id();
            $table->string('key', 10)->unique();
            $table->unsignedSmallInteger('position')->unique();
            $table->string('title', 100);
            $table->text('goal');
            $table->json('steps');
            $table->json('roles');
            $table->string('checkpoint', 30);
            $table->text('expected');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('qa_tasks');
    }
};
