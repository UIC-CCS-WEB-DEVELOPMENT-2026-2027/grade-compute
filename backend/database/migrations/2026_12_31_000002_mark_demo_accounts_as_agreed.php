<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * The demo accounts, and on the test site the QA accounts, count as having agreed
     * to the Privacy Notice (SPEC.md §6, T-JM-128): they are nobody's. Only the demo
     * accounts the seeders make, because anyone may have registered another address
     * like theirs. Every other account is asked at its next visit.
     */
    public function up(): void
    {
        $demo = [
            'ysa@student.edu',
            'maria@faculty.edu',
            'parent@compugrade.edu',
            ...array_map(fn (int $n) => sprintf('student%02d@demo.test', $n), range(1, 40)),
        ];
        $agreed = ['privacy_accepted_at' => now(), 'privacy_notice_version' => '1'];

        DB::table('users')->whereNull('privacy_accepted_at')->whereIn('email', $demo)->update($agreed);
        if (! app()->environment('production')) {
            DB::table('users')->whereNull('privacy_accepted_at')->where('email', 'like', '%@qa.test')->update($agreed);
        }
    }

    /**
     * Nothing to undo: accounts that agreed since can't be told apart from these.
     */
    public function down(): void
    {
        //
    }
};
