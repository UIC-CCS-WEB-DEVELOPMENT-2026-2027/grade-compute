<?php

namespace App\Support\Qa;

use App\Models\User;
use InvalidArgumentException;

/**
 * Reads the QA task list, `docs/qa/TASKS.md` (T-JM-46, T-JM-58), whose format is
 * in `docs/qa/README.md`. Each task is a `## QA-n · Title` section with a
 * "Roles" and a "Starts from" line and, optionally, "Opens: the next day"; then
 * `### Goal`, `### Parts` (a task with several roles: "As your <role>: …"),
 * `### Steps` (a numbered list) and `### Expected result` sections.
 *
 * @phpstan-type Task array{key: string, position: int, title: string, roles: list<string>, checkpoint: string, opensNextDay: bool, goal: string, parts: list<array{role: string, text: string}>|null, steps: list<string>, expected: string}
 */
class TaskList
{
    /** The one value an "Opens" line may have. */
    public const OPENS_NEXT_DAY = 'the next day';

    /**
     * Words that point at the interface, which goals, parts and steps never use
     * (docs/qa/WRITING_TASKS.md).
     */
    public const INTERFACE_WORDS = [
        'click', 'clicks', 'clicking', 'tap', 'taps', 'button', 'buttons', 'menu', 'menus',
        'tab', 'tabs', 'page', 'pages', 'screen', 'screens', 'sidebar', 'dialog', 'icon', 'icons',
    ];

    /**
     * The tasks in the file's order.
     *
     * @return list<Task>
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
     * @return list<Task>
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
     * The writing rules a test can check (docs/qa/WRITING_TASKS.md), for a list
     * that parse() already read: tasks numbered in order, checkpoints that never
     * go back, no words that point at the interface, and parts for every task
     * with several roles. An empty list means the tasks keep the rules.
     *
     * @param  list<Task>  $tasks
     * @return list<string>
     */
    public static function problems(array $tasks): array
    {
        $problems = [];
        $words = '/\b('.implode('|', self::INTERFACE_WORDS).')\b/i';
        $lastCheckpoint = 0;
        $lastNumber = 0;
        foreach ($tasks as $index => $task) {
            $key = $task['key'];
            // Gaps are fine: a removed task's number is never used again.
            $number = (int) substr($key, strlen('QA-'));
            if ($number <= $lastNumber) {
                $problems[] = "$key is out of order: it comes after QA-$lastNumber.";
            }
            $lastNumber = $number;
            $checkpoint = (int) array_search($task['checkpoint'], Checkpoints::NAMES, true);
            if ($checkpoint < $lastCheckpoint) {
                $problems[] = "$key starts from \"{$task['checkpoint']}\", a checkpoint before the previous task's.";
            }
            $lastCheckpoint = max($lastCheckpoint, $checkpoint);
            if ($index === 0 && $task['opensNextDay']) {
                $problems[] = "$key is the first task, so it can't wait for the next day.";
            }

            $texts = ['goal' => [$task['goal']], 'steps' => $task['steps'], 'parts' => array_column($task['parts'] ?? [], 'text')];
            foreach ($texts as $where => $lines) {
                foreach ($lines as $line) {
                    if (preg_match_all($words, $line, $found) > 0) {
                        $problems[] = "$key: its $where point at the interface (\""
                            .implode('", "', array_unique(array_map('strtolower', $found[1]))).'").';
                    }
                }
            }

            $parts = $task['parts'];
            if (count($task['roles']) > 1 && $parts === null) {
                $problems[] = "$key uses several accounts, so it needs Parts.";
            }
            if ($parts !== null) {
                $unused = array_diff($task['roles'], array_column($parts, 'role'));
                if ($unused !== []) {
                    $problems[] = "$key lists ".implode(', ', $unused).' in Roles but in none of its parts.';
                }
                if (count($parts) < 2) {
                    $problems[] = "$key has Parts with only one part.";
                }
            }
        }

        return $problems;
    }

    /**
     * @return Task
     */
    private static function task(string $key, string $title, string $body, int $position): array
    {
        $roles = QaSite::list(self::line($key, $body, 'Roles'));
        $unknown = array_diff($roles, User::ROLES);
        if ($roles === [] || $unknown !== []) {
            throw new InvalidArgumentException("$key: \"Roles\" must list student, professor or parent.");
        }
        $checkpoint = self::line($key, $body, 'Starts from');
        if (! in_array($checkpoint, Checkpoints::NAMES, true)) {
            throw new InvalidArgumentException("$key: \"$checkpoint\" isn't a checkpoint (".implode(', ', Checkpoints::NAMES).').');
        }
        $opens = self::optionalLine($body, 'Opens');
        if ($opens !== null && $opens !== self::OPENS_NEXT_DAY) {
            throw new InvalidArgumentException("$key: \"Opens\" can only be \"".self::OPENS_NEXT_DAY.'".');
        }

        $parts = null;
        if (preg_match('/^### Parts\s*$/m', $body) === 1) {
            $parts = array_map(function (string $part) use ($key, $roles) {
                if (preg_match('/^As your (\w+):\s*(.+)$/s', $part, $match) !== 1 || ! in_array($match[1], $roles, true)) {
                    throw new InvalidArgumentException("$key: each part starts \"As your <role>:\", with one of the task's roles.");
                }

                return ['role' => $match[1], 'text' => ucfirst($match[2])];
            }, self::numbered($key, self::section($key, $body, 'Parts'), 'Parts'));
        }

        return [
            'key' => $key,
            'position' => $position,
            'title' => $title,
            'roles' => $roles,
            'checkpoint' => $checkpoint,
            'opensNextDay' => $opens !== null,
            'goal' => self::oneLine(self::section($key, $body, 'Goal')),
            'parts' => $parts,
            'steps' => self::numbered($key, self::section($key, $body, 'Steps'), 'Steps'),
            'expected' => self::oneLine(self::section($key, $body, 'Expected result')),
        ];
    }

    /**
     * A numbered list's items, each on one line.
     *
     * @return list<string>
     */
    private static function numbered(string $key, string $text, string $name): array
    {
        $items = [];
        foreach (preg_split('/^\d+\.\s+/m', $text) as $index => $item) {
            if ($index > 0) {
                $items[] = self::oneLine($item);
            }
        }
        if ($items === []) {
            throw new InvalidArgumentException("$key: \"$name\" must be a numbered list.");
        }

        return $items;
    }

    private static function line(string $key, string $body, string $name): string
    {
        return self::optionalLine($body, $name)
            ?? throw new InvalidArgumentException("$key has no \"- $name:\" line.");
    }

    private static function optionalLine(string $body, string $name): ?string
    {
        return preg_match('/^- '.preg_quote($name, '/').':\s*(.+)$/m', $body, $match) === 1 ? trim($match[1]) : null;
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
