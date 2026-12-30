<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * The demo accounts, and on the test site the QA accounts, count as confirmed:
     * nobody reads their emails (SPEC.md §6, T-JM-177). Only the demo accounts the
     * seeders make, because anyone may have registered another address like theirs.
     * Every other account confirms its own.
     */
    public function up(): void
    {
        $demo = [
            'ysa@student.edu',
            'maria@faculty.edu',
            'parent@compugrade.edu',
            ...array_map(fn (int $n) => sprintf('student%02d@demo.test', $n), range(1, 40)),
        ];

        DB::table('users')->whereNull('email_verified_at')->whereIn('email', $demo)
            ->update(['email_verified_at' => now()]);
        if (! app()->environment('production')) {
            DB::table('users')->whereNull('email_verified_at')->where('email', 'like', '%@qa.test')
                ->update(['email_verified_at' => now()]);
        }
    }

    /**
     * Nothing to undo: accounts confirmed since can't be told apart from these.
     */
    public function down(): void
    {
        //
    }
};
