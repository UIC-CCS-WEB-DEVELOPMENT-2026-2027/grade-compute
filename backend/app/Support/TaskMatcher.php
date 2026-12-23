<?php

namespace App\Support;

use App\Models\Task;
use Illuminate\Support\Collection;

/**
 * Finds which of a student's own tasks are a professor's tasks, when the student
 * links their own subject to the professor's class (spec/roles/professor.md §6).
 */
class TaskMatcher
{
    /** Text without capitals, spaces and punctuation: "Quiz #1" and "quiz 1" are the same. */
    public static function normalize(string $text): string
    {
        return preg_replace('/[^\p{L}\p{N}]+/u', '', mb_strtolower($text)) ?? '';
    }

    /**
     * Two tasks match when the term, the criterion, the maximum score and the title
     * are the same. When two could match the same one, none of them does: the
     * student decides. A title with no letters or digits never matches.
     *
     * @param  Collection<int, Task>  $own
     * @param  Collection<int, Task>  $class
     * @return array<int, int> the student's task id => the professor's task id
     */
    public static function match(Collection $own, Collection $class): array
    {
        $ownByKey = $own->groupBy(self::key(...));
        $classByKey = $class->groupBy(self::key(...));

        $matches = [];
        foreach ($ownByKey as $key => $tasks) {
            $others = $classByKey->get($key);
            if ($key !== '' && $tasks->count() === 1 && $others?->count() === 1) {
                $matches[$tasks->first()->id] = $others->first()->id;
            }
        }

        return $matches;
    }

    /** What must be the same for two tasks to match, or '' for a title that can't. */
    private static function key(Task $task): string
    {
        $title = self::normalize($task->title);

        return $title === '' ? '' : json_encode([$task->term, $task->criterion_key, $task->max_score, $title]);
    }
}
