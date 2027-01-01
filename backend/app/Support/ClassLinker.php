<?php

namespace App\Support;

use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\Task;
use App\Models\TermPlan;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Links a student's own subject to a professor's class, when they join with the
 * class's code (spec/roles/professor.md §6). The student sees first which tasks
 * merge, and chooses for each of the others; link() then does exactly that:
 *
 * 1. The student gets an enrolment in the professor's class, or the one they had there
 *    before they left it, with the record's target. What is linked then replaces their
 *    own scores and plans from before (ClassMembership).
 * 2. A merged or paired task goes, and its score becomes the student's own score on
 *    the professor's task, unless it's more than that task's maximum.
 * 3. A kept task moves there as a custom task, with its score. Under a criterion
 *    the professor's rule lacks it stays saved but doesn't count. A task in a term
 *    the class doesn't show can't be kept there (T-JM-147): it moves to the class's
 *    one period, is paired with a task in it, or is removed.
 * 4. A removed task is deleted with its score.
 * 5. Term targets carry over. Sandbox plans carry over for the criteria the
 *    professor's rule also has; draft scores are dropped, since they belonged to
 *    the old tasks.
 *
 * All of it happens in one transaction, or none of it.
 */
class ClassLinker
{
    public const CHANGED = 'The tasks changed since you opened this. Look at the link again.';

    /**
     * Links the student's own enrolment into the professor's class and returns the new enrolment.
     *
     * @param  list<array{ownTaskId: int, action: string, taskId?: int|null}>  $outcomes  one per task of the student's own subject
     *
     * @throws ValidationException when the outcomes don't fit both classes' tasks as they are now
     */
    public static function link(Enrolment $own, SchoolClass $professorsClass, array $outcomes): Enrolment
    {
        return DB::transaction(function () use ($own, $professorsClass, $outcomes) {
            // Held, so a task or score saved in another tab isn't lost with the subject.
            $ownClass = SchoolClass::whereKey($own->school_class_id)->lockForUpdate()->first() ?? throw self::changed();
            $ownTasks = self::ownTasks($own)->lockForUpdate()->get()->keyBy('id');
            $classTasks = self::classTasks($professorsClass)->lockForUpdate()->get()->keyBy('id');
            self::checkOutcomes($outcomes, $ownTasks, $classTasks, $professorsClass->terms());

            $enrolment = ClassMembership::enter($professorsClass, $own->student()->firstOrFail(), $own->desired_final_grade, $own->course_goal);

            self::moveTasks($own, $enrolment, collect($outcomes), $classTasks);
            self::movePlans($own, $enrolment, $professorsClass->computationRule->leafIds());

            $own->delete();
            $ownClass->delete();

            return $enrolment;
        });
    }

    /**
     * The link preview for the join form (spec/api.md §5.3): the class's tasks, and
     * the student's own subjects this semester with the tasks each one would link.
     *
     * @return array{tasks: list<array<string, mixed>>, ownSubjects: list<array<string, mixed>>}
     */
    public static function preview(int $studentId, SchoolClass $professorsClass): array
    {
        $names = $professorsClass->computationRule->leafNames();
        $classTasks = self::inTermOrder(self::classTasks($professorsClass)->get());

        return [
            'tasks' => $classTasks->map(fn (Task $task) => [
                'id' => $task->id,
                'term' => $task->term,
                'title' => $task->title,
                'criterionName' => $names[$task->criterion_key] ?? $task->criterion_key,
                'maxScore' => $task->max_score,
            ])->all(),
            'ownSubjects' => self::ownSubjects($studentId, $professorsClass)
                ->map(fn (Enrolment $own) => self::ownSubject($own, $professorsClass, $classTasks))
                ->all(),
        ];
    }

    /**
     * The student's own subjects in the class's semester, the ones with the same
     * code first, then the same title, then the rest.
     *
     * @return Collection<int, Enrolment>
     */
    public static function ownSubjects(int $studentId, SchoolClass $professorsClass): Collection
    {
        $order = ['code' => 0, 'title' => 1, '' => 2];

        return Enrolment::query()
            ->with(['schoolClass.subject', 'schoolClass.computationRule', 'termPlans'])
            ->where('student_id', $studentId)
            ->whereHas('schoolClass', fn ($class) => $class
                ->whereNull('professor_id')
                ->where('semester', $professorsClass->semester)
                ->where('academic_year', $professorsClass->academic_year))
            ->orderBy('id')
            ->get()
            ->sortBy(fn (Enrolment $own) => $order[self::reason($own, $professorsClass) ?? ''])
            ->values()
            ->toBase();
    }

    /**
     * The student's own subject with the class's code in its semester, if any: a
     * student can't have both, so the link is needed.
     */
    public static function ownSubjectFor(int $studentId, SchoolClass $professorsClass): ?Enrolment
    {
        return self::ownSubjects($studentId, $professorsClass)
            ->first(fn (Enrolment $own) => self::reason($own, $professorsClass) === 'code');
    }

    /** Why one of the student's own subjects is likely the class: `code`, `title` or null. */
    private static function reason(Enrolment $own, SchoolClass $professorsClass): ?string
    {
        foreach (['code' => 'subject_code', 'title' => 'subject_name'] as $reason => $column) {
            $text = TaskMatcher::normalize($own->schoolClass->subject->{$column});
            if ($text !== '' && $text === TaskMatcher::normalize($professorsClass->subject->{$column})) {
                return $reason;
            }
        }

        return null;
    }

    /**
     * One of the student's own subjects in the preview. countsIfKept: whether the
     * task counts once it is the student's own in the class, kept or moved.
     *
     * @param  Collection<int, Task>  $classTasks
     * @return array<string, mixed>
     */
    private static function ownSubject(Enrolment $own, SchoolClass $professorsClass, Collection $classTasks): array
    {
        $leaves = $professorsClass->computationRule->leafIds();
        $tasks = self::inTermOrder(self::ownTasks($own)->with('scores')->get());
        $matches = TaskMatcher::match($tasks, $classTasks);

        return [
            'enrolmentId' => $own->id,
            'subjectCode' => $own->schoolClass->subject->subject_code,
            'subjectName' => $own->schoolClass->subject->subject_name,
            'reason' => self::reason($own, $professorsClass),
            'ruleFrom' => $own->schoolClass->computationRule->rule_name,
            'draftScoresDropped' => $own->termPlans->contains(fn (TermPlan $plan) => ! empty($plan->draft_scores)),
            'tasks' => $tasks->map(fn (Task $task) => [
                'id' => $task->id,
                'term' => $task->term,
                'title' => $task->title,
                'score' => $task->scores->first()?->student_reported_score,
                'maxScore' => $task->max_score,
                'matchId' => $matches[$task->id] ?? null,
                'countsIfKept' => in_array($task->criterion_key, $leaves, true),
            ])->all(),
        ];
    }

    /**
     * Refuses outcomes that aren't what the student could have chosen from the tasks
     * as they are now: every own task once, a matching task merged with its match,
     * and any other paired with a task of the same term that nothing else takes. One
     * in a term the class doesn't show isn't kept there, and pairs with a task in a
     * term it does show.
     *
     * @param  list<array{ownTaskId: int, action: string, taskId?: int|null}>  $outcomes
     * @param  Collection<int, Task>  $ownTasks
     * @param  Collection<int, Task>  $classTasks
     * @param  list<string>  $shownTerms
     */
    private static function checkOutcomes(array $outcomes, Collection $ownTasks, Collection $classTasks, array $shownTerms): void
    {
        $outcomes = collect($outcomes);
        $matches = TaskMatcher::match($ownTasks, $classTasks);
        $isHidden = fn (int $ownTaskId) => ! in_array($ownTasks->get($ownTaskId)?->term, $shownTerms, true);
        $pairs = $outcomes->where('action', 'pair')->pluck('taskId', 'ownTaskId');

        $everyTaskOnce = $outcomes->pluck('ownTaskId')->sort()->values()->all()
            === $ownTasks->keys()->sort()->values()->all();
        $matchesMerged = collect($matches)
            ->every(fn (int $taskId, int $ownTaskId) => $pairs->get($ownTaskId) === $taskId);
        $pairsFit = $pairs->unique()->count() === $pairs->count()
            && $pairs->every(fn (?int $taskId, int $ownTaskId) => $classTasks->has($taskId)
                && ($isHidden($ownTaskId) && ! isset($matches[$ownTaskId])
                    ? in_array($classTasks->get($taskId)->term, $shownTerms, true)
                    : $classTasks->get($taskId)->term === $ownTasks->get($ownTaskId)?->term));
        $staysFit = $outcomes->where('action', 'keep')->every(fn (array $outcome) => ! $isHidden($outcome['ownTaskId']))
            && $outcomes->where('action', 'move')->every(fn (array $outcome) => $isHidden($outcome['ownTaskId']));

        if (! $everyTaskOnce || ! $matchesMerged || ! $pairsFit || ! $staysFit) {
            throw self::changed();
        }
    }

    /** The refusal for tasks that changed since the preview (spec/api.md §5.3). */
    public static function changed(): ValidationException
    {
        return ValidationException::withMessages(['outcomes' => self::CHANGED]);
    }

    /**
     * @param  Collection<int, array{ownTaskId: int, action: string, taskId?: int|null}>  $outcomes
     * @param  Collection<int, Task>  $classTasks
     */
    private static function moveTasks(Enrolment $own, Enrolment $enrolment, Collection $outcomes, Collection $classTasks): void
    {
        $kept = $outcomes->whereIn('action', ['keep', 'move'])->pluck('ownTaskId');
        Task::whereIn('id', $kept)->update([
            'school_class_id' => $enrolment->school_class_id,
            'enrolment_id' => $enrolment->id,
            'sequence_number' => null,
        ]);
        $own->scores()->whereIn('task_id', $kept)->update(['enrolment_id' => $enrolment->id]);
        self::moveToShownTerm($enrolment->schoolClass, $outcomes);

        // $enrolment's scores are from before the student left the class, if they were in it.
        self::giveScores($outcomes, $own->scores()->get(), $enrolment, $classTasks);

        // The merged, paired and removed tasks, with any score that didn't move.
        Task::whereIn('id', $outcomes->whereNotIn('action', ['keep', 'move'])->pluck('ownTaskId'))->delete();
    }

    /**
     * Puts the moved tasks in the class's one period. Only a class with one period
     * hides terms.
     *
     * @param  Collection<int, array{ownTaskId: int, action: string, taskId?: int|null}>  $outcomes
     */
    public static function moveToShownTerm(SchoolClass $class, Collection $outcomes): void
    {
        Task::whereIn('id', $outcomes->where('action', 'move')->pluck('ownTaskId'))->update(['term' => $class->terms()[0]]);
    }

    /**
     * Makes each paired task's score the student's own score on the professor's
     * task, unless it's more than that task's maximum.
     *
     * @param  Collection<int, array{ownTaskId: int, action: string, taskId?: int|null}>  $outcomes
     * @param  Collection<int, Score>  $ownScores  the scores of the student's own tasks
     * @param  Enrolment  $enrolment  in the professor's class
     * @param  Collection<int, Task>  $classTasks  by id
     */
    public static function giveScores(Collection $outcomes, Collection $ownScores, Enrolment $enrolment, Collection $classTasks): void
    {
        $scores = $ownScores->whereNotNull('student_reported_score')->keyBy('task_id');
        $there = $enrolment->scores()->get()->keyBy('task_id');
        foreach ($outcomes->where('action', 'pair') as ['ownTaskId' => $ownTaskId, 'taskId' => $taskId]) {
            /** @var Score|null $score */
            $score = $scores->get($ownTaskId);
            if ($score === null || $score->student_reported_score > $classTasks->get($taskId)->max_score) {
                continue;
            }
            if ($there->has($taskId)) {
                $there->get($taskId)->update($score->only(['student_reported_score', 'student_scored_at']));
            } else {
                $score->update(['task_id' => $taskId, 'enrolment_id' => $enrolment->id]);
            }
        }
    }

    /**
     * @param  list<string>  $leaves
     */
    private static function movePlans(Enrolment $own, Enrolment $enrolment, array $leaves): void
    {
        foreach ($own->termPlans as $plan) {
            /** @var TermPlan $plan */
            $enrolment->termPlans()->where('term', $plan->term)->delete();
            $plan->update([
                'enrolment_id' => $enrolment->id,
                'criteria' => self::keepLeaves($plan->criteria, $leaves),
                'draft_scores' => null,
            ]);
        }
    }

    /**
     * Every task of a student-made class: they are all the student's own.
     *
     * @return Builder<Task>
     */
    private static function ownTasks(Enrolment $own): Builder
    {
        return Task::query()->where('school_class_id', $own->school_class_id)->orderBy('id');
    }

    /**
     * The professor's tasks, without their students' custom tasks.
     *
     * @return Builder<Task>
     */
    private static function classTasks(SchoolClass $professorsClass): Builder
    {
        return Task::query()->where('school_class_id', $professorsClass->id)->whereNull('enrolment_id')->orderBy('id');
    }

    /**
     * @param  Collection<int, Task>  $tasks
     * @return Collection<int, Task>
     */
    private static function inTermOrder(Collection $tasks): Collection
    {
        return $tasks->sortBy(fn (Task $task) => array_search($task->term, Task::TERMS, true))->values()->toBase();
    }

    /**
     * @param  array<string, mixed>|null  $criteria
     * @param  list<string>  $leaves
     * @return array<string, mixed>|null
     */
    private static function keepLeaves(?array $criteria, array $leaves): ?array
    {
        if ($criteria === null) {
            return null;
        }
        $kept = array_intersect_key($criteria, array_flip($leaves));

        return $kept === [] ? null : $kept;
    }
}
