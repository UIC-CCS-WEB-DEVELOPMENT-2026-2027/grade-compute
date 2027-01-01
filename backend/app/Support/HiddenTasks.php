<?php

namespace App\Support;

use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Task;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

/**
 * The student's own tasks in a term their class doesn't show (T-JM-147,
 * spec/roles/professor.md §6): Midterm or Finals, in a class with one grading
 * period. They count nowhere, so the student says where each one goes: to the
 * class's one period, to the professor's task it is the same as, or away.
 */
class HiddenTasks
{
    public const CHANGED = 'The tasks changed since you opened this. Look at them again.';

    /**
     * Saves every answer, or none (422) when they don't fit the tasks as they are now.
     *
     * @param  list<array{ownTaskId: int, action: string, taskId?: int|null}>  $outcomes  one for each of the hidden tasks
     *
     * @throws ValidationException
     */
    public static function place(Enrolment $enrolment, array $outcomes): void
    {
        StudentEdits::whileOpen($enrolment, function () use ($enrolment, $outcomes) {
            $class = $enrolment->schoolClass;
            $outcomes = collect($outcomes);
            $hidden = $enrolment->customTasks()->whereNotIn('term', $class->terms())->lockForUpdate()->get()->keyBy('id');
            $free = self::freeTasks($class, $enrolment);
            self::check($outcomes, $hidden, $free);

            ClassLinker::moveToShownTerm($class, $outcomes);
            ClassLinker::giveScores($outcomes, $enrolment->scores()->whereIn('task_id', $hidden->keys())->get(), $enrolment, $free);
            // The paired and removed tasks, with any score that didn't move.
            Task::whereIn('id', $outcomes->where('action', '!=', 'move')->pluck('ownTaskId'))->delete();
        });
    }

    /**
     * The professor's tasks that one of the student's own can be: in a term the class
     * shows, with no score of the student's own that pairing would replace.
     *
     * @return Collection<int, Task>
     */
    private static function freeTasks(SchoolClass $class, Enrolment $enrolment): Collection
    {
        $scored = $enrolment->scores()->whereNotNull('student_reported_score')->pluck('task_id');

        return Task::query()
            ->where('school_class_id', $class->id)
            ->whereNull('enrolment_id')
            ->whereIn('term', $class->terms())
            ->whereNotIn('id', $scored)
            ->lockForUpdate()
            ->get()
            ->keyBy('id');
    }

    /**
     * Every hidden task once, and each pair with a free task that no other takes.
     *
     * @param  Collection<int, array{ownTaskId: int, action: string, taskId?: int|null}>  $outcomes
     * @param  Collection<int, Task>  $hidden
     * @param  Collection<int, Task>  $free
     */
    private static function check(Collection $outcomes, Collection $hidden, Collection $free): void
    {
        $paired = $outcomes->where('action', 'pair')->pluck('taskId');
        $everyTaskOnce = $outcomes->pluck('ownTaskId')->sort()->values()->all() === $hidden->keys()->sort()->values()->all();
        $pairsFit = $paired->unique()->count() === $paired->count() && $paired->every(fn (?int $taskId) => $free->has($taskId));

        if (! $everyTaskOnce || ! $pairsFit) {
            throw ValidationException::withMessages(['outcomes' => self::CHANGED]);
        }
    }
}
