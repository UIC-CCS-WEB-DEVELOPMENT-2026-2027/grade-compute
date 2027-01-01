<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

// The first copy runs again: it may have run while the version before it was still
// serving, and that one moves only the class.
// It runs against whatever the app has become, so it uses the query builder and
// its own list of terms, never the app's classes.
return new class extends Migration
{
    /** The terms each grading period shows, as they were on T-JM-209. */
    private const PERIOD_TERMS = [
        'prelim-midterm-finals' => ['prelim', 'midterm', 'finals'],
        'whole-course' => ['prelim'],
        'three-terms' => ['prelim', 'midterm', 'finals'],
    ];

    /**
     * Gives each term a class shows the class's own status and dates, where the
     * term rows don't add up to them. Rows that do are a real state, and stay.
     */
    public function up(): void
    {
        DB::table('school_classes')->whereNotNull('professor_id')->orderBy('id')->each(function (object $class) {
            $terms = self::PERIOD_TERMS[$class->grading_periods] ?? self::PERIOD_TERMS['prelim-midterm-finals'];
            $statuses = DB::table('class_term_grades')->where('school_class_id', $class->id)
                ->whereIn('term', $terms)->pluck('status', 'term');
            if (self::summary(array_map(fn (string $term) => $statuses[$term] ?? 'entering', $terms)) === $class->grade_status) {
                return;
            }

            DB::table('class_term_grades')->upsert(
                array_map(fn (string $term) => [
                    'school_class_id' => $class->id,
                    'term' => $term,
                    'status' => $class->grade_status,
                    'released_at' => $class->released_at,
                    'review_until' => $class->review_until,
                    'finalized_at' => $class->finalized_at,
                    'created_at' => now(),
                    'updated_at' => now(),
                ], $terms),
                ['school_class_id', 'term'],
                ['status', 'released_at', 'review_until', 'finalized_at', 'updated_at'],
            );
        });
    }

    /**
     * Nothing to take back: the rows go with their table.
     */
    public function down(): void {}

    /** The class's status for these statuses of its terms. */
    private static function summary(array $statuses): string
    {
        return match (true) {
            array_unique($statuses) === ['finalized'] => 'finalized',
            ! in_array('entering', $statuses, true) => 'under_review',
            default => 'entering',
        };
    }
};
