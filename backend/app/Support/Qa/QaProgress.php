<?php

namespace App\Support\Qa;

use App\Models\QaAssignment;
use App\Models\QaTask;
use App\Models\QaTester;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * A QA tester's progress through the task list (F25, spec/api.md §5.9): one open
 * task at a time, in order, kept in the database. Progress belongs to the
 * tester, so every one of their accounts sees the same task.
 */
class QaProgress
{
    public const OPEN_ALREADY = 'Finish or skip your current task first.';

    public const NONE_OPEN = 'Ask for a task first.';

    /**
     * What the panel shows: the open task, or null, and how many tasks are left.
     * The expected result is never part of it.
     *
     * @return array{task: array<string, mixed>|null, remaining: int}
     */
    public static function state(QaTester $tester): array
    {
        $open = self::open($tester);
        $finished = $tester->assignments()->where('status', '!=', 'open')->pluck('qa_task_id');

        return [
            'task' => $open === null ? null : self::present($open),
            'remaining' => self::tasksFor($tester)->whereNotIn('id', $finished)->count(),
        ];
    }

    /**
     * Opens the next task in order that the tester hasn't asked for yet and whose
     * roles they all test. Nothing happens when none is left.
     */
    public static function next(QaTester $tester): void
    {
        DB::transaction(function () use ($tester) {
            // One request at a time per tester, so two can't open two tasks.
            QaTester::whereKey($tester->id)->lockForUpdate()->first();
            if (self::open($tester) !== null) {
                abort(409, self::OPEN_ALREADY);
            }
            $asked = $tester->assignments()->pluck('qa_task_id');
            $task = self::tasksFor($tester)->whereNotIn('id', $asked)->first();
            if ($task !== null) {
                $tester->assignments()->create(['qa_task_id' => $task->id, 'status' => 'open']);
            }
        });
    }

    /** Shows the open task's steps, recording the first time they were shown. */
    public static function showSteps(QaTester $tester): void
    {
        $open = self::open($tester) ?? abort(409, self::NONE_OPEN);
        $open->steps_shown_at ??= now();
        $open->save();
    }

    /** Closes the open task as `done` or `skipped`, with the tester's words. */
    public static function finish(QaTester $tester, string $status, string $feedback): void
    {
        $open = self::open($tester) ?? abort(409, self::NONE_OPEN);
        $open->update(['status' => $status, 'feedback' => $feedback, 'finished_at' => now()]);
    }

    /**
     * For qa:reset: forgets the tester's assignments from this task on, so it is
     * their next task again. Does nothing for a task that isn't loaded.
     */
    public static function restartFrom(QaTester $tester, string $key): void
    {
        $task = QaTask::where('key', $key)->first();
        if ($task === null) {
            return;
        }
        $tester->assignments()
            ->whereIn('qa_task_id', QaTask::where('position', '>=', $task->position)->select('id'))
            ->delete();
    }

    private static function open(QaTester $tester): ?QaAssignment
    {
        return $tester->assignments()->where('status', 'open')->with('task')->first();
    }

    /**
     * The tasks the tester's roles allow, in order.
     *
     * @return Collection<int, QaTask>
     */
    private static function tasksFor(QaTester $tester): Collection
    {
        return QaTask::orderBy('position')->get()->filter->isFor($tester)->values();
    }

    /**
     * @return array<string, mixed>
     */
    private static function present(QaAssignment $open): array
    {
        $shown = $open->steps_shown_at !== null;
        $task = [
            'key' => $open->task->key,
            'title' => $open->task->title,
            'goal' => $open->task->goal,
            'roles' => $open->task->roles,
            'stepsShown' => $shown,
        ];

        return $shown ? [...$task, 'steps' => $open->task->steps] : $task;
    }
}
