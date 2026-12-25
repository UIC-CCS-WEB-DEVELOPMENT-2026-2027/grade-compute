<?php

// The rule maths matches the browser's (frontend/src/lib/rules.js). The expected
// multipliers below are what buildRuleMath() returns for the same trees.

use App\Support\RuleMath;

const SHAPE_MESSAGE = 'Each criterion needs an id, a name, a weight and its sub-criteria.';

function criterion(string $id, float $weight, array $children = [], ?string $name = null): array
{
    return ['id' => $id, 'name' => $name ?? $id, 'weight' => $weight, 'children' => $children];
}

it('apportions the leaves as the browser does', function (array $criteria, array $expected) {
    expect(RuleMath::error($criteria))->toBeNull()
        ->and(RuleMath::effectiveMultipliers($criteria))->toEqual($expected)
        ->and(RuleMath::multipliersMatch($criteria, $expected))->toBeTrue();
})->with([
    'the standard rule' => [
        [criterion('classwork', 0.7, [criterion('AT', 0.7), criterion('TLA', 0.3)]), criterion('Exam', 0.3)],
        ['AT' => 0.49, 'TLA' => 0.21, 'Exam' => 0.3],
    ],
    'thirds, ties to the leftmost' => [
        [criterion('A', 0.3333, [criterion('A1', 0.3333), criterion('A2', 0.3333), criterion('A3', 0.3334)]), criterion('B', 0.3333), criterion('C', 0.3334)],
        ['A1' => 0.1111, 'A2' => 0.1111, 'A3' => 0.1111, 'B' => 0.3333, 'C' => 0.3334],
    ],
    'three levels' => [
        [criterion('X', 0.6667, [criterion('X1', 0.5001, [criterion('X1a', 0.3333), criterion('X1b', 0.6667)]), criterion('X2', 0.4999)]), criterion('Y', 0.3333)],
        ['X1a' => 0.1111, 'X1b' => 0.2223, 'X2' => 0.3333, 'Y' => 0.3333],
    ],
]);

it('refuses multipliers that aren\'t the tree\'s', function (array $sent) {
    $criteria = [criterion('AT', 0.7), criterion('Exam', 0.3)];

    expect(RuleMath::multipliersMatch($criteria, $sent))->toBeFalse();
})->with([
    'another split' => [['AT' => 0.6, 'Exam' => 0.4]],
    'a missing leaf' => [['AT' => 1.0]],
    'an extra leaf' => [['AT' => 0.7, 'Exam' => 0.3, 'Lab' => 0.0]],
    'not numbers' => [['AT' => 'a lot', 'Exam' => 0.3]],
]);

it('gives the editor\'s message for a tree it wouldn\'t make', function (array $criteria, string $message) {
    expect(RuleMath::error($criteria))->toBe($message);
})->with([
    'nothing' => [[], 'Add at least one criterion.'],
    'not 100%' => [[criterion('AT', 0.7), criterion('Exam', 0.2)], 'The criteria in Grade must add up to 100%.'],
    'under 1%' => [[criterion('AT', 0.995), criterion('Exam', 0.005)], 'Exam must be at least 1%.'],
    'a nested level not 100%' => [[criterion('C', 0.7, [criterion('AT', 0.5), criterion('TLA', 0.4)]), criterion('Exam', 0.3)], 'The criteria in C must add up to 100%.'],
    'no name' => [[criterion('AT', 0.7, name: ' '), criterion('Exam', 0.3)], 'Enter a name.'],
    'a long name' => [[criterion('AT', 0.7, name: str_repeat('a', 31)), criterion('Exam', 0.3)], 'Names can be at most 30 characters.'],
    'a name twice' => [[criterion('a', 0.7, name: 'Quiz'), criterion('b', 0.3, name: 'quiz')], '"quiz" is already used in this level.'],
    'an id twice' => [[criterion('AT', 0.7), criterion('AT', 0.3, name: 'Other')], 'Two criteria share the same id.'],
    'nine at one level' => [array_map(fn ($i) => criterion("c$i", $i === 8 ? 0.2 : 0.1), range(1, 9)), 'A level can have at most 8 criteria.'],
    'four levels' => [[criterion('a', 1, [criterion('b', 1, [criterion('c', 1, [criterion('d', 1)])])])], 'Criteria can only be nested 3 levels deep.'],
    'not a criterion' => [[['id' => 'AT']], SHAPE_MESSAGE],
    'named criteria instead of a list' => [['x' => criterion('AT', 1)], SHAPE_MESSAGE],
    'named sub-criteria instead of a list' => [[criterion('A', 1, ['x' => criterion('AT', 1)])], SHAPE_MESSAGE],
    'a number as an id' => [[['id' => 5, 'name' => 'AT', 'weight' => 1, 'children' => []]], SHAPE_MESSAGE],
    'text as a weight' => [[['id' => 'AT', 'name' => 'AT', 'weight' => '1', 'children' => []]], SHAPE_MESSAGE],
    'weights beyond 0 to 1' => [[criterion('AT', 1.5), criterion('Exam', -0.5)], SHAPE_MESSAGE],
]);

it('refuses an id the app couldn\'t use', function (string $id) {
    expect(RuleMath::error([criterion($id, 1, name: 'Quizzes')]))
        ->toBe('"Quizzes" can\'t be saved as it is. Delete it and add it again.');
})->with([
    'an object\'s own name' => 'constructor',
    'another' => 'toString',
    'the tree\'s root' => 'grade',
    'underscores' => '__proto__',
    'a number' => '12',
    'a dot' => 'a.b',
    'a line break' => "crit\n",
    'too long' => str_repeat('a', 61),
]);

it('accepts the ids the editor and the seed data make', function (string $id) {
    expect(RuleMath::error([criterion($id, 1, name: 'Quizzes')]))->toBeNull();
})->with(['crit-a1b2c3', 'AT', 'co1-at', 'st1', str_repeat('a', 60)]);

it('keeps only the parts a criterion has', function () {
    $criteria = [[...criterion('A', 1, [[...criterion('B', 1), 'note' => 'x']], ' Quiz '), 'color' => 'red']];

    expect(RuleMath::normalize($criteria))->toBe([criterion('A', 1, [criterion('B', 1)], 'Quiz')]);
});
