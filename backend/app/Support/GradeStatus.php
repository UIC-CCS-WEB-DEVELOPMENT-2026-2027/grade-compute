<?php

namespace App\Support;

use App\Models\SchoolClass;
use App\Models\Task;
use App\Models\User;
use Closure;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * A class's final grades (spec/roles/professor.md §15): entering scores, then
 * under review, then finalized, and back under review with a reason. Every
 * move and every check of a finalized class goes through here.
 *
 * Each term moves on its own, and the class's status sums up its terms. The
 * class's row is locked with FOR UPDATE, never FOR SHARE: TiDB, the hosted
 * database, refuses shared locks. class_term_grades is never locked on its own,
 * only read inside the class's lock.
 */
class GradeStatus
{
    public const CLOSED = 'The grades of this class are finalized. Reopen them to make changes.';

    public const CLOSED_TO_JOINING = "The grades of this class are finalized, so it can't be joined.";

    public const RULE_LOCKED = 'A finalized class uses this rule. Duplicate it to make changes.';

    public const MOVED = "This class's grades have already moved on.";

    /** Entering scores to under review: the students check their grades. */
    public static function release(SchoolClass $class, User $professor, ?string $reviewUntil, ?string $term = null): void
    {
        self::move($class, $professor, $term, 'entering', 'under_review', [
            'released_at' => now(),
            'review_until' => $reviewUntil,
        ]);
    }

    /** Under review to finalized: the term's grade is final. */
    public static function finalize(SchoolClass $class, User $professor, ?string $term = null): void
    {
        self::move($class, $professor, $term, 'under_review', 'finalized', ['finalized_at' => now()]);
    }

    /** Finalized back to under review. The old review date has no meaning any more. */
    public static function reopen(SchoolClass $class, User $professor, string $reason, ?string $term = null): void
    {
        self::move($class, $professor, $term, 'finalized', 'under_review', [
            'finalized_at' => null,
            'review_until' => null,
        ], $reason);
    }

    /**
     * Writes where each shown term is to its row, so that a move starts from rows
     * that add up to the class. Call it while the class is locked.
     */
    public static function settleTerms(SchoolClass $class): void
    {
        $class->load('termGrades');
        // All read before the first write, which could change whether the rows add up.
        $answers = [];
        foreach ($class->terms() as $term) {
            $answers[$term] = $class->termGrade($term);
        }
        foreach ($answers as $term => $answer) {
            self::writeTerm($class, $term, $answer);
        }
        $class->unsetRelation('termGrades');
    }

    /**
     * Sums up the class's status and dates from the terms it shows. Call it while
     * the class is locked.
     */
    public static function summarize(SchoolClass $class): void
    {
        $rows = $class->termGrades()->whereIn('term', $class->terms())->get()->keyBy('term');
        $status = SchoolClass::summaryStatus(array_map(
            fn (string $term) => $rows->get($term)?->status ?? 'entering',
            $class->terms(),
        ));
        $class->forceFill([
            'grade_status' => $status,
            'released_at' => $status === 'entering' ? null : $rows->max('released_at'),
            'review_until' => $status === 'entering' ? null : $rows->max('review_until'),
            'finalized_at' => $status === 'finalized' ? $rows->max('finalized_at') : null,
        ])->save();
        $class->unsetRelation('termGrades');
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
     * ensureOpen for a change to these terms: it is refused if one of them is
     * finalized too.
     *
     * @param  list<string>  $terms
     */
    public static function ensureTermsOpen(SchoolClass $class, array $terms, ?string $message = null): void
    {
        self::refuseFinalized(SchoolClass::whereKey($class->id)->lockForUpdate()->firstOrFail(), $terms, $message);
    }

    /**
     * Refuses a change when the class is finalized, or one of the terms it touches
     * is (403, with those `terms`). It takes the class as given, without a lock.
     *
     * @param  list<string>  $terms
     */
    public static function refuseFinalized(SchoolClass $class, array $terms, ?string $message = null): void
    {
        $finalized = $terms === [] ? [] : array_values(array_intersect($class->finalizedTerms(), $terms));
        if ($finalized === []) {
            abort_if($class->isFinalized(), 403, $message ?? self::CLOSED);

            return;
        }
        // With no term left open, and so with one period, there is no term to single out.
        $message ??= $class->isFinalized()
            ? self::CLOSED
            : self::sayFinalized($class, $finalized, '. Reopen :them to make changes.');
        throw new HttpResponseException(response()->json(['message' => $message, 'terms' => $finalized], 403));
    }

    /**
     * "Prelim is finalized" or "Prelim and Midterm are finalized", then the rest of
     * the sentence, where `:them` is "it" or "them".
     *
     * @param  list<string>  $terms
     */
    public static function sayFinalized(SchoolClass $class, array $terms, string $rest): string
    {
        $names = implode(' and ', array_map($class->termLabel(...), $terms));
        [$verb, $them] = count($terms) === 1 ? ['is', 'it'] : ['are', 'them'];

        return "$names $verb finalized".str_replace(':them', $them, $rest);
    }

    /**
     * Makes a professor's change to a class unless its grades, or those of a term
     * it touches, are finalized by now, and returns what $write returns. The class
     * is held meanwhile, so its changes are made one after the other, and $class
     * is as it is now.
     *
     * @param  list<string>  $terms
     */
    public static function whileOpen(SchoolClass $class, Closure $write, array $terms = []): mixed
    {
        return DB::transaction(function () use ($class, $write, $terms) {
            $stored = SchoolClass::whereKey($class->id)->lockForUpdate()->firstOrFail();
            self::refuseFinalized($stored, $terms);
            $class->setRawAttributes($stored->getAttributes(), true)->setRelations([]);

            return $write();
        });
    }

    /**
     * Each task that counts with the number of students who have no official
     * score for it, in term order; a task everyone has a score for isn't listed.
     * A term narrows it to that term's tasks.
     *
     * @return list<array{taskId: int, title: string, term: string, count: int}>
     */
    public static function missingScores(SchoolClass $class, ?string $term = null): array
    {
        $terms = self::termsOf($class, $term);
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
    public static function unacknowledgedQuestions(SchoolClass $class, ?string $term = null): int
    {
        return self::openQuestions($class, $term)->whereNull('acknowledged_at')->count();
    }

    /** How many of the class's questions have no reply. */
    public static function unansweredQuestions(SchoolClass $class, ?string $term = null): int
    {
        return self::openQuestions($class, $term)->whereNull('replied_at')->count();
    }

    /** Whether any student in the class has an official score that counts in the term. */
    public static function hasScores(SchoolClass $class, string $term): bool
    {
        return $class->tasks()->whereNull('enrolment_id')->where('term', $term)
            ->whereIn('criterion_key', $class->computationRule->leafIds())
            ->whereHas('scores', fn ($scores) => $scores->whereNotNull('official_score')->whereHas('enrolment'))
            ->exists();
    }

    /**
     * The term, or without one every term the class shows.
     *
     * @return list<string>
     */
    private static function termsOf(SchoolClass $class, ?string $term): array
    {
        return $term === null ? $class->terms() : [$term];
    }

    /**
     * The questions on the term's tasks, of the students in the class now: a former
     * student's can't be answered. One on a hidden term's task holds up nothing.
     */
    private static function openQuestions(SchoolClass $class, ?string $term): HasManyThrough
    {
        return $class->scoreQuestions()->whereNull('enrolments.ended_at')
            ->whereHas('task', fn ($tasks) => $tasks->whereIn('term', self::termsOf($class, $term)));
    }

    /** The grades move forward only once the professor has read every question (§16). */
    private static function ensureQuestionsAcknowledged(SchoolClass $class, ?string $term): void
    {
        $count = self::unacknowledgedQuestions($class, $term);
        if ($count > 0) {
            $questions = $count === 1 ? '1 question' : "$count questions";
            throw ValidationException::withMessages(['questions' => "Acknowledge $questions from your students first."]);
        }
    }

    /** @param  array<string, mixed>  $columns */
    private static function writeTerm(SchoolClass $class, string $term, array $columns): void
    {
        $row = $class->termGrades->firstWhere('term', $term)
            ?? $class->termGrades()->make()->forceFill(['term' => $term]);
        $row->forceFill($columns)->save();
    }

    /**
     * Moves one term, or without one every shown term, with one history row, or
     * nothing. A term in any other status now (another tab moved it) is a 409. The
     * class is held, so no question can be sent between the check and the move.
     *
     * @param  array<string, mixed>  $columns
     */
    private static function move(SchoolClass $class, User $professor, ?string $term, string $from, string $to, array $columns, ?string $reason = null): void
    {
        DB::transaction(function () use ($class, $professor, $term, $from, $to, $columns, $reason) {
            $stored = SchoolClass::whereKey($class->id)->lockForUpdate()->firstOrFail();
            if ($term !== null && ! in_array($term, $stored->terms(), true)) {
                throw ValidationException::withMessages(['term' => SchoolClass::TERM_NOT_SHOWN]);
            }
            // A refusal below takes the settled rows back with it.
            self::settleTerms($stored);
            $terms = self::termsOf($stored, $term);
            foreach ($terms as $each) {
                abort_if($stored->gradeStatusOf($each) !== $from, 409, self::MOVED);
            }
            if ($from !== 'finalized') {
                self::ensureQuestionsAcknowledged($stored, $term);
            }
            foreach ($terms as $each) {
                self::writeTerm($stored, $each, ['status' => $to, ...$columns]);
            }
            self::summarize($stored);
            $stored->gradeStatusChanges()->create([
                'term' => $term,
                'from_status' => $from,
                'to_status' => $to,
                'reason' => $reason,
                'changed_by' => $professor->id,
            ]);
        });
        $class->refresh();
    }
}
