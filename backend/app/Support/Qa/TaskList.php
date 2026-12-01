<?php

namespace App\Support\Qa;

use App\Models\User;
use InvalidArgumentException;

/**
 * Reads the QA task list, `docs/qa/TASKS.md` (T-JM-46), whose format is in
 * `docs/qa/README.md`. Each task is a `## QA-n · Title` section with a "Roles"
 * and a "Starts from" line, then `### Goal`, `### Steps` (a numbered list) and
 * `### Expected result` sections.
 */
class TaskList
{
    /**
     * The tasks in the file's order.
     *
     * @return list<array{key: string, position: int, title: string, roles: list<string>, checkpoint: string, goal: string, steps: list<string>, expected: string}>
     */
    public static function fromFile(?string $path = null): array
    {
        $path ??= config('qa.tasks_file');
        if (! is_string($path) || ! is_file($path)) {
            throw new InvalidArgumentException("The QA task list can't be read: $path");
        }

        return self::parse((string) file_get_contents($path));
    }

    /**
     * @return list<array{key: string, position: int, title: string, roles: list<string>, checkpoint: string, goal: string, steps: list<string>, expected: string}>
     */
    public static function parse(string $markdown): array
    {
        $markdown = str_replace("\r\n", "\n", $markdown);
        $parts = preg_split('/^## (QA-\d+) · (.+)$/m', $markdown, -1, PREG_SPLIT_DELIM_CAPTURE);
        $tasks = [];
        for ($i = 1; $i < count($parts); $i += 3) {
            $tasks[] = self::task($parts[$i], trim($parts[$i + 1]), $parts[$i + 2] ?? '', count($tasks) + 1);
        }
        if ($tasks === []) {
            throw new InvalidArgumentException('The QA task list has no tasks.');
        }
        $keys = array_column($tasks, 'key');
        if (count($keys) !== count(array_unique($keys))) {
            throw new InvalidArgumentException('Two QA tasks have the same number.');
        }

        return $tasks;
    }

    /**
     * The task with this key (`QA-4`).
     *
     * @param  list<array<string, mixed>>  $tasks
     * @return array<string, mixed>
     */
    public static function find(array $tasks, string $key): array
    {
        foreach ($tasks as $task) {
            if (strcasecmp($task['key'], $key) === 0) {
                return $task;
            }
        }

        throw new InvalidArgumentException("There is no task $key in the QA task list.");
    }

    /**
     * @return array{key: string, position: int, title: string, roles: list<string>, checkpoint: string, goal: string, steps: list<string>, expected: string}
     */
    private static function task(string $key, string $title, string $body, int $position): array
    {
        $roles = QaSite::list(self::line($key, $body, 'Roles'));
        $unknown = array_diff($roles, User::ROLES);
        if ($roles === [] || $unknown !== []) {
            throw new InvalidArgumentException("$key: \"Roles\" must list student, professor, admin or parent.");
        }
        $checkpoint = self::line($key, $body, 'Starts from');
        if (! in_array($checkpoint, Checkpoints::NAMES, true)) {
            throw new InvalidArgumentException("$key: \"$checkpoint\" isn't a checkpoint (".implode(', ', Checkpoints::NAMES).').');
        }

        $steps = [];
        foreach (preg_split('/^\d+\.\s+/m', self::section($key, $body, 'Steps')) as $index => $step) {
            if ($index > 0) {
                $steps[] = self::oneLine($step);
            }
        }
        if ($steps === []) {
            throw new InvalidArgumentException("$key: \"Steps\" must be a numbered list.");
        }

        return [
            'key' => $key,
            'position' => $position,
            'title' => $title,
            'roles' => $roles,
            'checkpoint' => $checkpoint,
            'goal' => self::oneLine(self::section($key, $body, 'Goal')),
            'steps' => $steps,
            'expected' => self::oneLine(self::section($key, $body, 'Expected result')),
        ];
    }

    private static function line(string $key, string $body, string $name): string
    {
        if (preg_match('/^- '.preg_quote($name, '/').':\s*(.+)$/m', $body, $match) !== 1) {
            throw new InvalidArgumentException("$key has no \"- $name:\" line.");
        }

        return trim($match[1]);
    }

    /** A `### Name` section's text, up to the next heading or the end. */
    private static function section(string $key, string $body, string $name): string
    {
        if (preg_match('/^### '.preg_quote($name, '/').'[^\n]*\n(.*?)(?=^#{2,3} |\z)/ms', $body, $match) !== 1
            || trim($match[1]) === '') {
            throw new InvalidArgumentException("$key has no \"### $name\" section.");
        }

        return trim($match[1]);
    }

    /** Paragraphs keep their breaks; the lines inside one are joined. */
    private static function oneLine(string $text): string
    {
        $paragraphs = preg_split('/\n\s*\n/', trim($text));

        return implode("\n\n", array_map(
            fn (string $paragraph) => trim(preg_replace('/\s*\n\s*/', ' ', $paragraph)),
            $paragraphs,
        ));
    }
}
