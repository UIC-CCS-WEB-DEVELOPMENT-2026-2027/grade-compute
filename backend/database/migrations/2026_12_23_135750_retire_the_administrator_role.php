<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The administrator role is removed (SPEC.md §1, T-JM-117): nothing waits for an
     * administrator any more, and their accounts are deleted. The enum columns keep
     * the values no longer used, because TiDB doesn't document removing one.
     *
     * An administrator with a class can't be deleted (`school_classes` restricts it),
     * so that is checked before anything changes.
     */
    public function up(): void
    {
        $administrators = DB::table('users')->where('role', 'admin')->pluck('id');
        $withClasses = $administrators->intersect(
            DB::table('school_classes')->pluck('created_by')
                ->merge(DB::table('school_classes')->pluck('professor_id')),
        );
        if ($withClasses->isNotEmpty()) {
            throw new RuntimeException('Administrator accounts still have classes: '.$withClasses->implode(', ').'.');
        }

        // MySQL can't undo a column change, so a second try after a failure skips the ones made.
        if (! Schema::hasColumn('verification_requests', 'closed_at')) {
            Schema::table('verification_requests', function (Blueprint $table) {
                $table->timestamp('closed_at')->nullable()->after('decided_at');
            });
        }

        DB::transaction(function () use ($administrators) {
            DB::table('users')->where('role', 'professor')->where('status', 'pending')
                ->update(['status' => 'active']);
            DB::table('parent_links')->whereIn('status', ['pending', 'waiting_for_student'])->update([
                'status' => 'rejected',
                'note' => 'The school approval step was removed. Ask the student for a new link.',
            ]);
            DB::table('verification_requests')->whereIn('status', ['pending', 'link_proposed'])
                ->whereNull('closed_at')->update(['closed_at' => now()]);
            DB::table('school_classes')->whereNull('professor_id')->where('status', 'rejected')
                ->update(['status' => 'pending']);

            // Their activity log entries and decisions stay, with no user (set null on delete).
            DB::table('sessions')->whereIn('user_id', $administrators)->delete();
            DB::table('users')->whereIn('id', $administrators)->delete();
        });

        if (Schema::hasColumn('profiles', 'parent_link_variant')) {
            Schema::table('profiles', function (Blueprint $table) {
                $table->dropColumn('parent_link_variant');
            });
        }
    }

    /**
     * Restores the columns only. The deleted accounts, and the statuses as they were,
     * come back only from a backup (docs/BACKUP_PLAN.md).
     */
    public function down(): void
    {
        Schema::table('profiles', function (Blueprint $table) {
            $table->enum('parent_link_variant', ['code', 'details', 'name_number'])->nullable();
        });
        Schema::table('verification_requests', function (Blueprint $table) {
            $table->dropColumn('closed_at');
        });
    }
};
