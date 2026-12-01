<?php

namespace App\Support\Qa;

use App\Models\QaAssignment;
use App\Models\QaTask;
use App\Models\QaTester;
use App\Support\Semesters;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * A QA tester's progress through the task list (F25, spec/api.md §5.9): one open
 * task at a time, in order, kept in the database. Progress belongs to the
 * tester, so every one of their accounts sees the same task. A task in parts
 * moves from part to part when the tester says so; a task that opens the next
 * day waits until the day after the tester finished the one before, in Manila
 * time (T-JM-58).
 */
class QaProgress
{
    public const OPEN_ALREADY = 'Finish or skip your current task first.';

    public const NONE_OPEN = 'Ask for a task first.';

    public const LAST_PART = "This is the task's last part.";

    /**
     * What the panel shows: the open task, or null; how many tasks are left;
     * and, with no task open, when the next one opens if it waits for the next
     * day. The expected result is never part of it.
     *
     * @return array{task: array<string, mixed>|null, remaining: int, opensAt: string|null}
     */
    public static function state(QaTester $tester): array
    {
        $open = self::open($tester);
        $finished = $tester->assignments()->where('status', '!=', 'open')->pluck('qa_task_id');

        return [
            'task' => $open === null ? null : self::present($open),
            'remaining' => self::tasksFor($tester)->whereNotIn('id', $finished)->count(),
            'opensAt' => $open === null ? self::opensAt($tester)?->toJSON() : null,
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
            $opensAt = self::opensAt($tester);
            if ($opensAt !== null) {
                abort(409, 'Your next task opens on '.$opensAt->timezone(Semesters::TIMEZONE)->format('l, j F').'.');
            }
            $task = self::nextTask($tester);
            if ($task !== null) {
                $tester->assignments()->create(['qa_task_id' => $task->id, 'status' => 'open']);
            }
        });
    }

    /** Moves the open task, done in parts, on to its next part. */
    public static function nextPart(QaTester $tester): void
    {
        $open = self::open($tester) ?? abort(409, self::NONE_OPEN);
        if ($open->part >= count($open->task->parts ?? [])) {
            abort(409, self::LAST_PART);
        }
        $open->increment('part');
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

    /** The next task in order that the tester hasn't asked for yet. */
    private static function nextTask(QaTester $tester): ?QaTask
    {
        $asked = $tester->assignments()->pluck('qa_task_id');

        return self::tasksFor($tester)->whereNotIn('id', $asked)->first();
    }

    /**
     * When the next task opens, if it waits for the next day and the tester last
     * finished a task today (Manila time): the midnight after that day. Null when
     * it can be asked for now.
     */
    private static function opensAt(QaTester $tester): ?Carbon
    {
        $task = self::nextTask($tester);
        if ($task === null || ! $task->opens_next_day) {
            return null;
        }
        $finished = $tester->assignments()->whereNotNull('finished_at')->max('finished_at');
        if ($finished === null) {
            return null;
        }
        $opensAt = Carbon::parse($finished, 'UTC')->timezone(Semesters::TIMEZONE)->startOfDay()->addDay()->utc();

        return now()->lt($opensAt) ? $opensAt : null;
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
        if ($open->task->parts !== null) {
            $task = [...$task, 'parts' => $open->task->parts, 'part' => $open->part];
        }

        return $shown ? [...$task, 'steps' => $open->task->steps] : $task;
    }
}
