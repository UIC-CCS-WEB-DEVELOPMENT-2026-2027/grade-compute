<?php

use App\Models\User;
use App\Models\VerificationRequest;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('deleting the requester deletes the request', function () {
    $request = VerificationRequest::factory()->create([
        'requested_by' => User::factory(),
    ]);

    User::find($request->requested_by)->delete();

    expect(VerificationRequest::find($request->id))->toBeNull();
});
