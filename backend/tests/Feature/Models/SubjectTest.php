<?php

use App\Models\SchoolClass;
use App\Models\Subject;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('a subject has its creator and its classes', function () {
    $subject = Subject::factory()->create();
    $class = SchoolClass::factory()->create(['subject_id' => $subject->id]);

    expect($subject->creator->id)->toBe($subject->created_by)
        ->and($subject->schoolClasses->modelKeys())->toBe([$class->id]);
});

test('a subject code and name pair is unique', function () {
    Subject::factory()->create(['subject_code' => 'IT101', 'subject_name' => 'Computer Systems']);

    expect(fn () => Subject::factory()->create([
        'subject_code' => 'IT101',
        'subject_name' => 'Computer Systems',
    ]))->toThrow(QueryException::class);
});

test('deleting the creator keeps the subject', function () {
    $subject = Subject::factory()->create();

    $subject->creator->delete();

    expect($subject->fresh()->created_by)->toBeNull();
});

test('a subject with classes can not be deleted', function () {
    $subject = Subject::factory()->create();
    SchoolClass::factory()->create(['subject_id' => $subject->id]);

    expect(fn () => $subject->delete())->toThrow(QueryException::class);
});
