<?php

namespace App\Support;

use Illuminate\Support\Carbon;

/**
 * The school semesters, worked out in Manila time as the browser does today
 * (frontend/src/lib/subjects.js): August to December is the first semester,
 * January to May the second, June and July the summer. An academic year starts
 * in August, written `2026-2027` (spec/data-model.md §5).
 */
class Semesters
{
    public const TIMEZONE = 'Asia/Manila';

    /** An academic year's semesters, in order. */
    private const IN_ORDER = ['first', 'second', 'summer'];

    /**
     * The semester and academic year it is now in Manila, or at the given time.
     *
     * @return array{semester: string, academicYear: string}
     */
    public static function current(?Carbon $at = null): array
    {
        $date = ($at ?? Carbon::now())->copy()->setTimezone(self::TIMEZONE);
        $start = $date->month >= 8 ? $date->year : $date->year - 1;
        $semester = match (true) {
            $date->month >= 8 => 'first',
            $date->month <= 5 => 'second',
            default => 'summer',
        };

        return ['semester' => $semester, 'academicYear' => $start.'-'.($start + 1)];
    }

    /** Whether this semester ended before the one it is now in Manila, or at the given time. */
    public static function isPast(string $semester, string $academicYear, ?Carbon $at = null): bool
    {
        $current = self::current($at);

        return self::order($semester, $academicYear) < self::order($current['semester'], $current['academicYear']);
    }

    /** A number that grows with time: each academic year's semesters after the year before's. */
    public static function order(string $semester, string $academicYear): int
    {
        return (int) $academicYear * count(self::IN_ORDER) + (int) array_search($semester, self::IN_ORDER, true);
    }
}
