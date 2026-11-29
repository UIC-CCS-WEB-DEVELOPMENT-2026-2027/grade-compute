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
        Schema::create('school_classes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('subject_id')->constrained()->restrictOnDelete();
            $table->foreignId('professor_id')->nullable()->constrained('users')->restrictOnDelete();
            $table->string('professor_name', 100)->nullable();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->string('program_section', 30);
            $table->enum('semester', ['first', 'second', 'summer']);
            $table->string('academic_year', 9);
            $table->unsignedTinyInteger('units')->default(3);
            $table->foreignId('computation_rule_id')->constrained()->restrictOnDelete();
            $table->enum('status', ['verified', 'pending', 'rejected']);
            $table->string('join_code', 8)->nullable()->unique();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('school_classes');
    }
};
