<?php

// The QA task list's format (docs/qa/README.md), read by qa:reset (T-JM-45).

use App\Support\Qa\TaskList;

function qaTask(string $key = 'QA-1', array $lines = []): string
{
    $lines = array_merge(['roles' => '- Roles: student, parent', 'from' => '- Starts from: subjects'], $lines);

    return "## $key · Record your Prelim scores\n\n{$lines['roles']}\n{$lines['from']}\n\n"
        ."### Goal\n\nQA201's Prelim grade is\nexactly 82.9.\n\n"
        ."### Steps\n\n1. Sign in as your\n   student.\n2. Add the tasks.\n\n"
        ."### Expected result (reviewer only)\n\nThe grade is 82.9.\n\n";
}

it('reads each task in order, with its lines joined', function () {
    $tasks = TaskList::parse("# QA tasks\n\nIntro.\n\n".qaTask('QA-1').qaTask('QA-2'));

    expect($tasks)->toHaveCount(2)
        ->and($tasks[1]['position'])->toBe(2)
        ->and($tasks[0])->toBe([
            'key' => 'QA-1',
            'position' => 1,
            'title' => 'Record your Prelim scores',
            'roles' => ['student', 'parent'],
            'checkpoint' => 'subjects',
            'goal' => "QA201's Prelim grade is exactly 82.9.",
            'steps' => ['Sign in as your student.', 'Add the tasks.'],
            'expected' => 'The grade is 82.9.',
        ]);
});

it('reads Windows line endings', function () {
    expect(TaskList::parse(str_replace("\n", "\r\n", qaTask()))[0]['steps'])->toHaveCount(2);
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
    'no steps' => [str_replace(['1. ', '2. '], '', qaTask())],
]);

it('refuses a file it cannot read', function () {
    expect(fn () => TaskList::fromFile(sys_get_temp_dir().'/no-such-qa-tasks.md'))
        ->toThrow(InvalidArgumentException::class);
});
