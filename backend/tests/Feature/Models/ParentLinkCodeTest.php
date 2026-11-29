<?php

use App\Models\ParentLinkCode;
use Carbon\CarbonInterface;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('a link code belongs to its student and expires at a time', function () {
    $code = ParentLinkCode::factory()->create();

    expect($code->student->id)->toBe($code->student_id)
        ->and($code->fresh()->expires_at)->toBeInstanceOf(CarbonInterface::class);
});

test('the code hash is hidden', function () {
    $code = ParentLinkCode::factory()->create();

    expect($code->toArray())->not->toHaveKey('code_hash');
});

test('a student has one code at a time', function () {
    $code = ParentLinkCode::factory()->create();

    expect(fn () => ParentLinkCode::factory()->create(['student_id' => $code->student_id]))
        ->toThrow(QueryException::class);
});

test('deleting the student deletes the code', function () {
    $code = ParentLinkCode::factory()->create();

    $code->student->delete();

    expect(ParentLinkCode::find($code->id))->toBeNull();
});
