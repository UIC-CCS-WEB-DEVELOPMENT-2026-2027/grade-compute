<?php

// app:seed-if-empty (routes/console.php, T-JM-8): the hosted database gets
// the seed data once, when it has no accounts, and never again.

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('loads the seed data into a database with no accounts', function () {
    $this->artisan('app:seed-if-empty')->assertSuccessful();

    expect(User::where('email', 'ysa@student.edu')->exists())->toBeTrue();
});

it('leaves a database with accounts as it is', function () {
    User::factory()->create(['email' => 'someone@student.edu']);

    $this->artisan('app:seed-if-empty')
        ->expectsOutput('Accounts exist: the seed data is not loaded again.')
        ->assertSuccessful();

    expect(User::count())->toBe(1);
});
