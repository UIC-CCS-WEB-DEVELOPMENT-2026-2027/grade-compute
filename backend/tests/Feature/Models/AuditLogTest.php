<?php

use App\Models\AuditLog;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('an entry belongs to the administrator who acted', function () {
    $entry = AuditLog::factory()->create(['subject_id' => 42]);

    expect($entry->user->role)->toBe('admin')
        ->and($entry->fresh()->subject_id)->toBe(42);
});

test('deleting the administrator keeps the entry', function () {
    $entry = AuditLog::factory()->create();

    $entry->user->delete();

    expect($entry->fresh()->user_id)->toBeNull();
});
