<?php

use App\Models\ParentLink;
use Carbon\CarbonInterface;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('a link has its parent, student and decider', function () {
    $link = ParentLink::factory()->approved()->create();

    expect($link->parent->role)->toBe('parent')
        ->and($link->student->id)->toBe($link->student_id)
        ->and($link->decider->role)->toBe('admin')
        ->and($link->decided_at)->toBeInstanceOf(CarbonInterface::class);
});

test('every method and status can be saved', function () {
    foreach (ParentLink::METHODS as $method) {
        foreach (ParentLink::STATUSES as $status) {
            $link = ParentLink::factory()->create([
                'method' => $method,
                'status' => $status,
            ])->fresh();

            expect($link->method)->toBe($method)->and($link->status)->toBe($status);
        }
    }
});

test('a parent and a student have at most one link', function () {
    $link = ParentLink::factory()->create();

    expect(fn () => ParentLink::factory()->create([
        'parent_id' => $link->parent_id,
        'student_id' => $link->student_id,
    ]))->toThrow(QueryException::class);
});

test('deleting the decider keeps the link', function () {
    $link = ParentLink::factory()->approved()->create();

    $link->decider->delete();

    expect($link->fresh()->decided_by)->toBeNull();
});

test('deleting the parent or the student deletes the link', function () {
    $first = ParentLink::factory()->create();
    $second = ParentLink::factory()->create();

    $first->parent->delete();
    $second->student->delete();

    expect(ParentLink::count())->toBe(0);
});
