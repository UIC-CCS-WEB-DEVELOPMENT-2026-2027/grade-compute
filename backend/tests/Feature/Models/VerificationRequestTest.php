<?php

use App\Models\SchoolClass;
use App\Models\User;
use App\Models\VerificationRequest;
use Carbon\CarbonInterface;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('a request has its class, requester, proposed class and decider', function () {
    $admin = User::factory()->admin()->create();
    $professorClass = SchoolClass::factory()->forProfessor()->create();
    $request = VerificationRequest::factory()->create([
        'status' => 'link_proposed',
        'proposed_class_id' => $professorClass->id,
        'decided_by' => $admin->id,
        'decided_at' => '2026-11-12 10:00:00',
    ]);

    expect($request->schoolClass->id)->toBe($request->school_class_id)
        ->and($request->requester->id)->toBe($request->schoolClass->created_by)
        ->and($request->proposedClass->is($professorClass))->toBeTrue()
        ->and($request->decider->is($admin))->toBeTrue()
        ->and($request->decided_at)->toBeInstanceOf(CarbonInterface::class);
});

test('every status can be saved', function () {
    foreach (VerificationRequest::STATUSES as $status) {
        $request = VerificationRequest::factory()->create(['status' => $status]);

        expect($request->fresh()->status)->toBe($status);
    }
});

test('deleting the proposed class or the administrator keeps the request', function () {
    $admin = User::factory()->admin()->create();
    $professorClass = SchoolClass::factory()->forProfessor()->create();
    $request = VerificationRequest::factory()->create([
        'proposed_class_id' => $professorClass->id,
        'decided_by' => $admin->id,
    ]);

    $professorClass->delete();
    $admin->delete();

    expect($request->fresh()->proposed_class_id)->toBeNull()
        ->and($request->fresh()->decided_by)->toBeNull();
});

test('deleting the requester deletes the request', function () {
    $request = VerificationRequest::factory()->create([
        'requested_by' => User::factory(),
    ]);

    $request->requester->delete();

    expect(VerificationRequest::find($request->id))->toBeNull();
});
