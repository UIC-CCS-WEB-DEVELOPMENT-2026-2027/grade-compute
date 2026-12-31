<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A parent's or guardian's answer for a student under 18 (spec/data-model.md §5,
     * T-JM-128). One per student: a new request replaces it.
     */
    public function up(): void
    {
        Schema::create('parental_consents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('parent_email');
            $table->string('token_hash', 64)->unique();
            $table->timestamp('expires_at');
            $table->string('name', 100)->nullable();
            $table->string('relationship', 50)->nullable();
            $table->timestamp('agreed_at')->nullable();
            $table->string('notice_version', 20)->nullable();
            $table->timestamp('refused_at')->nullable();
            $table->timestamp('delete_after')->nullable()->index();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('parental_consents');
    }
};
