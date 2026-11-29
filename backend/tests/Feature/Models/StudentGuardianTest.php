<?php

use App\Models\StudentGuardian;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('guardian details belong to their student', function () {
    $guardian = StudentGuardian::factory()->create();

    expect($guardian->student->id)->toBe($guardian->student_id);
});

test('the email is stored in lowercase', function () {
    $guardian = StudentGuardian::factory()->create(['email' => 'Liza.Ang@Example.COM']);

    expect($guardian->fresh()->email)->toBe('liza.ang@example.com');
});

test('deleting the student deletes their guardian details', function () {
    $guardian = StudentGuardian::factory()->create();

    $guardian->student->delete();

    expect(StudentGuardian::find($guardian->id))->toBeNull();
});
