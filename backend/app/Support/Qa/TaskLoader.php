<?php

namespace App\Support\Qa;

use App\Models\QaTask;
use Illuminate\Support\Facades\DB;

/**
 * Loads the QA task list into `qa_tasks` (qa:tasks-load; spec/data-model.md §5):
 * adds and updates tasks by key, and removes a task no longer in the list unless
 * a tester has started it.
 */
class TaskLoader
{
    /**
     * @param  list<array<string, mixed>>  $tasks  TaskList's tasks
     * @return array{loaded: int, removed: list<string>, kept: list<string>}
     */
    public static function load(array $tasks): array
    {
        QaSite::ensureEnabled();

        return DB::transaction(function () use ($tasks) {
            $keys = array_column($tasks, 'key');
            $gone = QaTask::whereNotIn('key', $keys)->withCount('assignments')->get();
            $removed = $gone->where('assignments_count', 0);
            $kept = $gone->where('assignments_count', '>', 0);
            QaTask::whereKey($removed->modelKeys())->delete();

            // Positions are unique: move every kept task out of the way first, so
            // a reordered list never collides with itself.
            $offset = 10000;
            QaTask::query()->get()->each(fn (QaTask $task) => $task->update(['position' => $task->position + $offset]));
            foreach ($tasks as $task) {
                QaTask::updateOrCreate(['key' => $task['key']], [
                    'position' => $task['position'],
                    'title' => $task['title'],
                    'goal' => $task['goal'],
                    'steps' => $task['steps'],
                    'parts' => $task['parts'],
                    'roles' => $task['roles'],
                    'checkpoint' => $task['checkpoint'],
                    'opens_next_day' => $task['opensNextDay'],
                    'expected' => $task['expected'],
                ]);
            }
            // A task kept for its progress goes after the list, in its old order.
            $last = count($tasks);
            QaTask::whereKey($kept->modelKeys())->orderBy('position')->get()
                ->each(fn (QaTask $task) => $task->update(['position' => ++$last]));

            return [
                'loaded' => count($tasks),
                'removed' => $removed->pluck('key')->values()->all(),
                'kept' => $kept->pluck('key')->values()->all(),
            ];
        });
    }
}
