<?php

// The QA task list's format (docs/qa/README.md), read by qa:reset (T-JM-45), and
// the writing rules a test can check (docs/qa/WRITING_TASKS.md, T-JM-58).

use App\Support\Qa\TaskList;

function qaTask(string $key = 'QA-1', array $lines = []): string
{
    $lines = array_merge([
        'roles' => '- Roles: student',
        'from' => '- Starts from: subjects',
        'opens' => '',
        'goal' => "QA201's Prelim grade is\nexactly 82.9.",
        'parts' => '',
        'steps' => "1. Sign in as your\n   student.\n2. Add the tasks.",
    ], $lines);
    $parts = $lines['parts'] === '' ? '' : "### Parts\n\n{$lines['parts']}\n\n";

    return "## $key · Record your Prelim scores\n\n{$lines['roles']}\n{$lines['from']}\n{$lines['opens']}\n\n"
        ."### Goal\n\n{$lines['goal']}\n\n$parts"
        ."### Steps\n\n{$lines['steps']}\n\n"
        ."### Expected result (reviewer only)\n\nThe grade is 82.9.\n\n";
}

/** A task in two parts, for the student and the parent. */
function qaTaskInParts(string $key = 'QA-1', array $lines = []): string
{
    return qaTask($key, [
        'roles' => '- Roles: student, parent',
        'parts' => "1. As your parent: ask to be\n   linked.\n2. As your student: allow it.",
        ...$lines,
    ]);
}

it('reads each task in order, with its lines joined', function () {
    $tasks = TaskList::parse("# QA tasks\n\nIntro.\n\n".qaTask('QA-1').qaTask('QA-2'));

    expect($tasks)->toHaveCount(2)
        ->and($tasks[1]['position'])->toBe(2)
        ->and($tasks[0])->toBe([
            'key' => 'QA-1',
            'position' => 1,
            'title' => 'Record your Prelim scores',
            'roles' => ['student'],
            'checkpoint' => 'subjects',
            'opensNextDay' => false,
            'goal' => "QA201's Prelim grade is exactly 82.9.",
            'parts' => null,
            'steps' => ['Sign in as your student.', 'Add the tasks.'],
            'expected' => 'The grade is 82.9.',
        ]);
});

it('reads the parts of a task, each with its account', function () {
    expect(TaskList::parse(qaTaskInParts())[0]['parts'])->toBe([
        ['role' => 'parent', 'text' => 'Ask to be linked.'],
        ['role' => 'student', 'text' => 'Allow it.'],
    ]);
});

it('reads a task that opens the next day', function () {
    expect(TaskList::parse(qaTask('QA-1', ['opens' => '- Opens: the next day']))[0]['opensNextDay'])->toBeTrue();
});

it('reads Windows line endings', function () {
    expect(TaskList::parse(str_replace("\n", "\r\n", qaTaskInParts()))[0])
        ->steps->toHaveCount(2)
        ->parts->toHaveCount(2);
});

it('finds a task by its key', function () {
    $tasks = TaskList::parse(qaTask('QA-1').qaTask('QA-2'));

    expect(TaskList::find($tasks, 'qa-2')['position'])->toBe(2)
        ->and(fn () => TaskList::find($tasks, 'QA-3'))->toThrow(InvalidArgumentException::class);
});

it('refuses a list it cannot trust', function (string $markdown) {
    expect(fn () => TaskList::parse($markdown))->toThrow(InvalidArgumentException::class);
})->with([
    'no tasks' => ['# QA tasks'],
    'the same number twice' => [qaTask('QA-1').qaTask('QA-1')],
    'an unknown role' => [qaTask('QA-1', ['roles' => '- Roles: registrar'])],
    'an unknown checkpoint' => [qaTask('QA-1', ['from' => '- Starts from: midterm'])],
    'no checkpoint' => [qaTask('QA-1', ['from' => ''])],
    'no steps' => [qaTask('QA-1', ['steps' => 'Sign in. Add the tasks.'])],
    'another opening' => [qaTask('QA-1', ['opens' => '- Opens: on Monday'])],
    'a part without its account' => [qaTaskInParts('QA-1', ['parts' => "1. Ask to be linked.\n2. As your student: allow it."])],
    "a part for a role the task doesn't list" => [qaTaskInParts('QA-1', ['parts' => "1. As your professor: approve.\n2. As your student: allow it."])],
    'no expected result' => [str_replace('The grade is 82.9.', '', qaTask())],
]);

it('refuses a file it cannot read', function () {
    expect(fn () => TaskList::fromFile(sys_get_temp_dir().'/no-such-qa-tasks.md'))
        ->toThrow(InvalidArgumentException::class);
});

it('finds no problem in tasks that keep the writing rules, a removed number included', function () {
    $tasks = TaskList::parse(qaTask('QA-1').qaTask('QA-2', ['opens' => '- Opens: the next day']).qaTaskInParts('QA-4'));

    expect(TaskList::problems($tasks))->toBe([]);
});

it('finds each writing rule a list breaks', function (string $markdown, string $problem) {
    expect(implode("\n", TaskList::problems(TaskList::parse($markdown))))->toContain($problem);
})->with([
    'a task out of order' => [qaTask('QA-1').qaTask('QA-3').qaTask('QA-2'), 'QA-2 is out of order: it comes after QA-3.'],
    'a checkpoint that goes back' => [
        qaTask('QA-1', ['from' => '- Starts from: prelims']).qaTask('QA-2'),
        'QA-2 starts from "subjects", a checkpoint before the previous task\'s.',
    ],
    'a goal that names a button' => [qaTask('QA-1', ['goal' => 'Press the Save button.']), 'QA-1: its goal point at the interface ("button").'],
    'a step that says click' => [qaTask('QA-1', ['steps' => '1. Click Add subject.']), 'QA-1: its steps point at the interface ("click").'],
    'a part that names a tab or a page' => [
        qaTaskInParts('QA-1', ['parts' => "1. As your parent: open the Students tab.\n2. As your student: open the page."]),
        'QA-1: its parts point at the interface ("tab").',
    ],
    'several roles without parts' => [qaTask('QA-1', ['roles' => '- Roles: student, parent']), 'QA-1 uses several accounts, so it needs Parts.'],
    'a role in no part' => [
        qaTaskInParts('QA-1', ['roles' => '- Roles: student, parent, professor']),
        'QA-1 lists professor in Roles but in none of its parts.',
    ],
    'a first task that waits' => [qaTask('QA-1', ['opens' => '- Opens: the next day']), "QA-1 is the first task, so it can't wait for the next day."],
]);

it('keeps the writing rules in docs/qa/TASKS.md', function () {
    $tasks = TaskList::fromFile(base_path('../docs/qa/TASKS.md'));

    expect(TaskList::problems($tasks))->toBe([])
        ->and(count($tasks))->toBeGreaterThanOrEqual(30);
});
