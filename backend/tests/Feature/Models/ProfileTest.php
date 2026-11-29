<?php

use App\Models\ParentLink;
use App\Models\Profile;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('a profile belongs to its user', function () {
    $user = User::factory()->create();
    $profile = Profile::factory()->for($user)->create();

    expect($profile->user->is($user))->toBeTrue();
});

test('the three notification toggles are on by default and cast to booleans', function () {
    $profile = Profile::factory()->create()->fresh();

    expect($profile->email_notifications)->toBeTrue()
        ->and($profile->system_notifications)->toBeTrue()
        ->and($profile->grade_notifications)->toBeTrue();

    $profile->update(['grade_notifications' => false]);

    expect($profile->fresh()->grade_notifications)->toBeFalse();
});

test('a user has at most one profile', function () {
    $user = User::factory()->create();
    Profile::factory()->for($user)->create();

    expect(fn () => Profile::factory()->for($user)->create())->toThrow(QueryException::class);
});

test('every parent-link variant can be saved', function () {
    foreach (ParentLink::METHODS as $variant) {
        $profile = Profile::factory()->create(['parent_link_variant' => $variant]);

        expect($profile->fresh()->parent_link_variant)->toBe($variant);
    }
});

test('deleting the user deletes the profile', function () {
    $profile = Profile::factory()->create();

    $profile->user->delete();

    expect(Profile::find($profile->id))->toBeNull();
});
