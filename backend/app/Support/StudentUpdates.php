<?php

namespace App\Support;

use App\Models\Enrolment;
use App\Models\GradeStatusChange;
use App\Models\Score;
use App\Models\ScoreChange;
use App\Models\ScoreQuestion;
use App\Models\Task;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection as Values;

/**
 * Recent Updates (spec/features.md F2a, T-1): what happened in a student's
 * professors' classes lately, read from the records themselves, so nothing is
 * stored for it. What the student did isn't in it, nor a class they left, nor a
 * term the class doesn't use. The screen writes the sentences.
 */
class StudentUpdates
{
    public const DAYS = 14;

    public const LIMIT = 30;

    /**
     * The newest first.
     *
     * @return list<array<string, mixed>>
     */
    public static function for(User $student): array
    {
        $enrolments = Enrolment::query()->where('student_id', $student->id)
            ->whereHas('schoolClass', fn (Builder $class) => $class->whereNotNull('professor_id'))
            ->with('schoolClass.subject')->get()->keyBy('id');
        if ($enrolments->isEmpty()) {
            return [];
        }
        $since = now()->subDays(self::DAYS);

        return collect()
            ->concat(self::gradeMoves($enrolments, $since))
            ->concat(self::answers($enrolments, $since))
            ->concat(self::changedScores($enrolments, $since))
            ->concat(self::newScores($enrolments, $since))
            ->sortByDesc(fn (array $update) => $update['at']->getTimestamp())
            ->take(self::LIMIT)
            ->map(fn (array $update) => [...$update, 'at' => $update['at']->toJSON()])
            ->values()
            ->all();
    }

    /**
     * First official scores: those one class got on one day, in Manila, are one
     * update, with its tasks in the order they were scored.
     *
     * @param  Collection<int, Enrolment>  $enrolments
     */
    private static function newScores(Collection $enrolments, Carbon $since): Values
    {
        return Score::query()->whereIn('enrolment_id', $enrolments->modelKeys())
            ->whereNotNull('official_score')->where('official_scored_at', '>=', $since)
            ->with('task')->orderBy('official_scored_at')->orderBy('id')->get()
            ->filter(fn (Score $score) => self::isShown($enrolments[$score->enrolment_id], $score->task))
            ->groupBy(fn (Score $score) => $score->enrolment_id.' '
                .$score->official_scored_at->copy()->setTimezone(Semesters::TIMEZONE)->toDateString())
            ->map(fn (Collection $scores) => self::update(
                'new_scores',
                $scores->last()->official_scored_at,
                $enrolments[$scores->first()->enrolment_id],
                $scores->first()->task->term,
                $scores->map(fn (Score $score) => self::task($score->task, $score->official_score))->values()->all(),
            ))
            ->values();
    }

    /** @param  Collection<int, Enrolment>  $enrolments */
    private static function changedScores(Collection $enrolments, Carbon $since): Values
    {
        return ScoreChange::query()->where('created_at', '>=', $since)
            ->whereHas('score', fn (Builder $score) => $score->whereIn('enrolment_id', $enrolments->modelKeys()))
            ->with('score.task')->latest('id')->get()
            ->filter(fn (ScoreChange $change) => self::isShown($enrolments[$change->score->enrolment_id], $change->score->task))
            ->map(fn (ScoreChange $change) => [
                ...self::update(
                    'changed_score',
                    $change->created_at,
                    $enrolments[$change->score->enrolment_id],
                    $change->score->task->term,
                    [self::task($change->score->task, $change->new_score)],
                ),
                'from' => $change->old_score,
                'to' => $change->new_score,
            ])
            ->toBase();
    }

    /**
     * Each move of a class's grades since the student joined it. Every move of the
     * class is read, so that a finalized one can say whether the final grade became
     * final with it.
     *
     * @param  Collection<int, Enrolment>  $enrolments
     */
    private static function gradeMoves(Collection $enrolments, Carbon $since): Values
    {
        $enrolmentOf = $enrolments->keyBy('school_class_id');
        $statuses = [];
        $updates = collect();
        $moves = GradeStatusChange::query()->whereIn('school_class_id', $enrolmentOf->keys())->orderBy('id')->get();
        foreach ($moves as $move) {
            $enrolment = $enrolmentOf[$move->school_class_id];
            $terms = $enrolment->schoolClass->terms();
            if ($move->term !== null && ! in_array($move->term, $terms, true)) {
                continue;
            }
            $statuses[$move->school_class_id] = [
                ...$statuses[$move->school_class_id] ?? array_fill_keys($terms, 'entering'),
                ...array_fill_keys($move->term === null ? $terms : [$move->term], $move->to_status),
            ];
            if ($move->created_at->lt($since) || $move->created_at->lt($enrolment->created_at)) {
                continue;
            }
            $kind = match (true) {
                $move->to_status === 'finalized' => 'finalized',
                $move->from_status === 'finalized' => 'reopened',
                default => 'released',
            };
            $updates->prepend([
                ...self::update($kind, $move->created_at, $enrolment, count($terms) === 1 ? null : $move->term),
                'changeId' => $move->id,
                ...$kind === 'finalized'
                    ? ['courseFinal' => array_unique(array_values($statuses[$move->school_class_id])) === ['finalized']]
                    : [],
            ]);
        }

        return $updates;
    }

    /** @param  Collection<int, Enrolment>  $enrolments */
    private static function answers(Collection $enrolments, Carbon $since): Values
    {
        return ScoreQuestion::query()->whereIn('enrolment_id', $enrolments->modelKeys())
            ->where('replied_at', '>=', $since)
            ->with(['task.scores' => fn ($scores) => $scores->whereIn('enrolment_id', $enrolments->modelKeys())])
            ->latest('id')->get()
            ->filter(fn (ScoreQuestion $question) => self::isShown($enrolments[$question->enrolment_id], $question->task))
            ->map(fn (ScoreQuestion $question) => self::update(
                'answered',
                $question->replied_at,
                $enrolments[$question->enrolment_id],
                $question->task->term,
                [self::task($question->task, $question->task->scores->first()?->official_score)],
            ))
            ->toBase();
    }

    /** Whether the subject's page shows the task, so the update can open it. */
    private static function isShown(Enrolment $enrolment, Task $task): bool
    {
        return in_array($task->term, $enrolment->schoolClass->terms(), true);
    }

    /**
     * @param  list<array<string, mixed>>  $tasks
     * @return array<string, mixed>
     */
    private static function update(string $kind, Carbon $at, Enrolment $enrolment, ?string $term, array $tasks = []): array
    {
        return [
            'kind' => $kind,
            'at' => $at,
            'enrolmentId' => $enrolment->id,
            'subjectCode' => $enrolment->schoolClass->subject->subject_code,
            'gradingPeriods' => $enrolment->schoolClass->grading_periods,
            'term' => $term,
            'tasks' => $tasks,
            'from' => null,
            'to' => null,
        ];
    }

    /** @return array{id: int, title: string, score: int|null, maxScore: int} */
    private static function task(Task $task, ?int $score): array
    {
        return ['id' => $task->id, 'title' => $task->title, 'score' => $score, 'maxScore' => $task->max_score];
    }
}
