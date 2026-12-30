<?php

namespace App\Support;

use App\Models\SchoolClass;
use App\Models\Task;
use Illuminate\Support\Collection;

/**
 * A class's task names don't repeat in a term (spec/roles/professor.md §5,
 * T-JM-199). The browser compares names the same way
 * (frontend/src/features/professor/lib/taskNames.js).
 */
class TaskNames
{
    /**
     * What two titles share when they're one name: capitals, spaces, dots and
     * dashes don't count ("TLA 1", "TLA.1" and "tla1"), except between two
     * digits ("Quiz 1.1" isn't "Quiz 11").
     */
    public static function key(string $title): string
    {
        return preg_replace_callback(
            '/([0-9]?)[\s.\p{Pd}]+(?=([0-9]?))/u',
            fn (array $match) => $match[1] !== '' && ($match[2] ?? '') !== '' ? $match[1].' ' : $match[1],
            mb_strtolower($title),
        ) ?? '';
    }

    public static function message(string $title): string
    {
        return "Another task this term is already named $title.";
    }

    /**
     * Each new or renamed task whose name another task of its term has, by the
     * names the save leaves. Tasks that already had one name before aren't
     * listed until one is renamed.
     *
     * @param  Collection<int, Task>  $stored  the class's tasks the save keeps, by id
     * @param  array<int|string, array{id: int|null, term: string, title: string}>  $saved  the save's new and changed tasks
     * @return array<int|string, string> the messages, by $saved's keys
     */
    public static function repeated(Collection $stored, array $saved): array
    {
        $savedIds = array_flip(array_filter(array_column($saved, 'id')));
        $names = $stored->reject(fn (Task $task) => isset($savedIds[$task->id]))
            ->map(fn (Task $task) => ['term' => $task->term, 'title' => $task->title, 'key' => self::key($task->title)])
            ->values()->all();
        $changed = array_map(fn (array $task) => [...$task, 'key' => self::key($task['title'])], $saved);

        $messages = [];
        foreach ($changed as $index => $task) {
            if ($task['id'] !== null && $stored->get($task['id'])?->title === $task['title']) {
                continue;
            }
            $others = [...$names, ...array_values(array_diff_key($changed, [$index => true]))];
            foreach ($others as $other) {
                if ($other['term'] === $task['term'] && $other['key'] === $task['key']) {
                    $messages[$index] = self::message($other['title']);
                    break;
                }
            }
        }

        return $messages;
    }

    /**
     * The class's own tasks, by id: a student's own tasks may have any name.
     *
     * @return Collection<int, Task>
     */
    public static function tasksOf(SchoolClass $class): Collection
    {
        return $class->tasks()->whereNull('enrolment_id')->get()->keyBy('id');
    }
}
