<?php

use App\Models\User;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// The hosted database gets the seed data once, when it has no accounts yet
// (owner decision, 2026-11-30); later starts leave it as it is. Run by
// docker/start.sh on every start (T-JM-8).
Artisan::command('app:seed-if-empty', function () {
    if (User::query()->exists()) {
        $this->info('Accounts exist: the seed data is not loaded again.');

        return;
    }
    $this->call('db:seed', ['--force' => true]);
})->purpose('Load the seed data into a database with no accounts');

// Deletes activity log entries and deactivated student and parent accounts
// two years on (spec/data-model.md §5, SPEC.md §6). Where Laravel's scheduler
// runs, daily; Render's free plan has none, so docker/start.sh also prunes on
// every start.
Schedule::command('model:prune')->daily();
