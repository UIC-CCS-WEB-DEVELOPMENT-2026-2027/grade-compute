<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A professor's invitation to a student, by email (spec/data-model.md §5, T-JM-161).
     */
    public function up(): void
    {
        Schema::create('class_invitations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_class_id')->constrained()->cascadeOnDelete();
            $table->string('email')->index();
            $table->timestamp('declined_at')->nullable();
            $table->timestamps();
            $table->unique(['school_class_id', 'email']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('class_invitations');
    }
};
