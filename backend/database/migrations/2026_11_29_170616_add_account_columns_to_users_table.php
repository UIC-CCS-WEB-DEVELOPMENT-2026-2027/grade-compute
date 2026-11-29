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
        Schema::table('users', function (Blueprint $table) {
            $table->string('name', 100)->change();
            $table->enum('role', ['student', 'professor', 'admin', 'parent'])->after('password');
            $table->enum('status', ['active', 'pending', 'deactivated'])->after('role');
            $table->timestamp('deactivated_at')->nullable()->after('status');
            $table->boolean('must_change_password')->default(false)->after('deactivated_at');
            $table->timestamp('privacy_accepted_at')->nullable()->after('must_change_password');
            $table->string('privacy_notice_version', 20)->nullable()->after('privacy_accepted_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'role',
                'status',
                'deactivated_at',
                'must_change_password',
                'privacy_accepted_at',
                'privacy_notice_version',
            ]);
            $table->string('name')->change();
        });
    }
};
