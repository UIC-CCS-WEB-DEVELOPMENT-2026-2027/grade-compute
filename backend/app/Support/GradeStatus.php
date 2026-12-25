<?php

namespace App\Support;

use App\Models\SchoolClass;
use App\Models\Task;
use App\Models\User;
use Closure;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * A class's final grades (spec/roles/professor.md §15): entering scores, then
 * under review, then finalized, and back under review with a reason. Every
 * move and every check of a finalized class goes through here.
 *
 * The class's row is locked with FOR UPDATE, never FOR SHARE: TiDB, the hosted
 * database, refuses shared locks.
 */
class GradeStatus
{
    public const CLOSED = 'The grades of this class are finalized. Reopen them to make changes.';

    public const CLOSED_TO_JOINING = "The grades of this class are finalized, so it can't be joined.";

    public const RULE_LOCKED = 'A finalized class uses this rule. Duplicate it to make changes.';

    public const MOVED = "This class's grades have already moved on.";

    /** Entering scores to under review: the students check their final grades. */
    public static function release(SchoolClass $class, User $professor, ?string $reviewUntil): void
    {
        self::move($class, $professor, 'entering', 'under_review', [
            'released_at' => now(),
            'review_until' => $reviewUntil,
        ]);
    }

    /** Under review to finalized: nothing in the class can be changed. */
    public static function finalize(SchoolClass $class, User $professor): void
    {
        self::move($class, $professor, 'under_review', 'finalized', ['finalized_at' => now()]);
    }

    /** Finalized back to under review. The old review date has no meaning any more. */
    public static function reopen(SchoolClass $class, User $professor, string $reason): void
    {
        self::move($class, $professor, 'finalized', 'under_review', [
            'finalized_at' => null,
            'review_until' => null,
        ], $reason);
    }

    /**
     * Refuses a change to a finalized class, reading its status as it is now.
     * Inside a transaction it also holds the class until the change is saved,
     * so the class can't be finalized in between.
     */
    public static function ensureOpen(SchoolClass $class, string $message = self::CLOSED): void
    {
        $status = SchoolClass::whereKey($class->id)->lockForUpdate()->value('grade_status');
        abort_if($status === 'finalized', 403, $message);
    }

    /**
     * Makes a professor's change to a class unless its grades are finalized by
     * now, and returns what $write returns. The class is held meanwhile, so its
     * changes are made one after the other, and $class is as it is now.
     */
    public static function whileOpen(SchoolClass $class, Closure $write): mixed
    {
        return DB::transaction(function () use ($class, $write) {
            $stored = SchoolClass::whereKey($class->id)->lockForUpdate()->firstOrFail();
            abort_if($stored->isFinalized(), 403, self::CLOSED);
            $class->setRawAttributes($stored->getAttributes(), true)->setRelations([]);

            return $write();
        });
    }

    /**
     * Each task that counts with the number of students who have no official
     * score for it, in term order; a task everyone has a score for isn't listed.
     *
     * @return list<array{taskId: int, title: string, term: string, count: int}>
     */
    public static function missingScores(SchoolClass $class): array
    {
        $terms = $class->terms();
        $criteria = $class->computationRule->leafIds();
        $students = $class->enrolments()->count();
        $tasks = $class->tasks()->whereNull('enrolment_id')
            ->whereIn('term', $terms)->whereIn('criterion_key', $criteria)
            ->withCount(['scores as scored_count' => fn ($scores) => $scores
                ->whereNotNull('official_score')->whereHas('enrolment')])
            ->get();

        return $tasks
            ->sortBy(fn (Task $task) => [
                array_search($task->term, $terms, true),
                array_search($task->criterion_key, $criteria, true),
                $task->sequence_number,
            ])
            ->map(fn (Task $task) => [
                'taskId' => $task->id,
                'title' => $task->title,
                'term' => $task->term,
                'count' => $students - (int) $task->scored_count,
            ])
            ->filter(fn (array $missing) => $missing['count'] > 0)
            ->values()
            ->all();
    }

    /** How many of the class's questions its professor hasn't acknowledged. */
    public static function unacknowledgedQuestions(SchoolClass $class): int
    {
        return self::openQuestions($class)->whereNull('acknowledged_at')->count();
    }

    /** How many of the class's questions have no reply. */
    public static function unansweredQuestions(SchoolClass $class): int
    {
        return self::openQuestions($class)->whereNull('replied_at')->count();
    }

    /** The questions of the students in the class now: a former student's can't be answered. */
    private static function openQuestions(SchoolClass $class): HasManyThrough
    {
        return $class->scoreQuestions()->whereNull('enrolments.ended_at');
    }

    /** The grades move forward only once the professor has read every question (§16). */
    private static function ensureQuestionsAcknowledged(SchoolClass $class): void
    {
        $count = self::unacknowledgedQuestions($class);
        if ($count > 0) {
            $questions = $count === 1 ? '1 question' : "$count questions";
            throw ValidationException::withMessages(['questions' => "Acknowledge $questions from your students first."]);
        }
    }

    /**
     * Makes one move with its history row, or neither. Any other status now
     * (another tab moved it) is a 409. The class is held, so no question can be
     * sent between the check and the move.
     *
     * @param  array<string, mixed>  $columns
     */
    private static function move(SchoolClass $class, User $professor, string $from, string $to, array $columns, ?string $reason = null): void
    {
        DB::transaction(function () use ($class, $professor, $from, $to, $columns, $reason) {
            $stored = SchoolClass::whereKey($class->id)->lockForUpdate()->firstOrFail();
            abort_if($stored->grade_status !== $from, 409, self::MOVED);
            if ($from !== 'finalized') {
                self::ensureQuestionsAcknowledged($stored);
            }
            $stored->forceFill(['grade_status' => $to, ...$columns])->save();
            $stored->gradeStatusChanges()->create([
                'from_status' => $from,
                'to_status' => $to,
                'reason' => $reason,
                'changed_by' => $professor->id,
            ]);
        });
        $class->refresh();
    }
}
