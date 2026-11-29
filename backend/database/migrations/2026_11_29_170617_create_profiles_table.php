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
        Schema::create('profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('username', 30)->nullable()->unique();
            $table->string('phone', 30)->nullable();
            $table->string('student_number', 30)->nullable();
            $table->string('program', 100)->nullable();
            $table->string('year_level', 30)->nullable();
            $table->string('program_section', 30)->nullable();
            $table->string('bio', 500)->nullable();
            $table->mediumText('photo')->nullable();
            $table->boolean('email_notifications')->default(true);
            $table->boolean('system_notifications')->default(true);
            $table->boolean('grade_notifications')->default(true);
            $table->enum('parent_link_variant', ['code', 'details', 'name_number'])->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('profiles');
    }
};
