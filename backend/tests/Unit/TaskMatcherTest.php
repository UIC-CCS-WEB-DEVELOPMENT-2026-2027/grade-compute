<?php

// Which of a student's own tasks are a professor's tasks (spec/roles/professor.md
// §6, Matching tasks).

use App\Models\Task;
use App\Support\TaskMatcher;
use Illuminate\Support\Collection;

/** Unsaved tasks from rows of [id, term, criterion_key, title, max_score]. */
function matcherTasks(array ...$rows): Collection
{
    return collect($rows)->map(fn (array $row) => (new Task)->forceFill(
        array_combine(['id', 'term', 'criterion_key', 'title', 'max_score'], $row),
    ));
}

it('compares text by its letters and digits only', function (string $text, string $normal) {
    expect(TaskMatcher::normalize($text))->toBe($normal);
})->with([
    ['cs 301', 'cs301'],
    ['CS-301', 'cs301'],
    ['  Quiz #1: Límites ', 'quiz1límites'],
    ['???', ''],
]);

it('matches the same term, criterion, maximum and title, ignoring capitals, spaces and punctuation', function () {
    expect(TaskMatcher::match(
        matcherTasks([1, 'prelim', 'quizzes', 'Quiz #1', 20]),
        matcherTasks([9, 'prelim', 'quizzes', 'quiz 1', 20]),
    ))->toBe([1 => 9]);
});

it('does not match another term, criterion, maximum or title', function (array $other) {
    expect(TaskMatcher::match(
        matcherTasks([1, 'prelim', 'quizzes', 'Quiz 1', 20]),
        matcherTasks($other),
    ))->toBe([]);
})->with([
    'term' => [[9, 'midterm', 'quizzes', 'Quiz 1', 20]],
    'criterion' => [[9, 'prelim', 'exam', 'Quiz 1', 20]],
    'maximum' => [[9, 'prelim', 'quizzes', 'Quiz 1', 25]],
    'title' => [[9, 'prelim', 'quizzes', 'Quiz 11', 20]],
]);

it('leaves duplicates on either side to the student', function () {
    $quiz = fn (int $id) => [$id, 'prelim', 'quizzes', 'Quiz 1', 20];

    expect(TaskMatcher::match(matcherTasks($quiz(1), $quiz(2)), matcherTasks($quiz(9))))->toBe([])
        ->and(TaskMatcher::match(matcherTasks($quiz(1)), matcherTasks($quiz(8), $quiz(9))))->toBe([]);
});

it('never matches titles with no letters or digits', function () {
    expect(TaskMatcher::match(
        matcherTasks([1, 'prelim', 'quizzes', '???', 20]),
        matcherTasks([9, 'prelim', 'quizzes', '!!!', 20]),
    ))->toBe([]);
});
