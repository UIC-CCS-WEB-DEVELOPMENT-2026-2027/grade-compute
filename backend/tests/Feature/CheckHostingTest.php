<?php

// Hosted, the API doesn't start without the secret Vercel sends (spec/api.md §3).

it('stops a hosted start with no origin secret', function (string $environment, ?string $secret) {
    app()->instance('env', $environment);
    config(['services.vercel.origin_secret' => $secret]);

    $this->artisan('app:check-hosting')
        ->expectsOutput('ORIGIN_SECRET is not set, so the API does not start. See docs/qa/SETUP.md, section 9.')
        ->assertExitCode(1);
})->with(['production', 'staging'])->with(['not set' => null, 'empty' => '', 'only spaces' => '  ']);

it('lets a hosted start with the secret go on', function (string $environment) {
    app()->instance('env', $environment);
    config(['services.vercel.origin_secret' => 'the-secret']);

    $this->artisan('app:check-hosting')->assertSuccessful();
})->with(['production', 'staging']);

it('needs no secret on a developer\'s machine', function () {
    app()->instance('env', 'local');
    config(['services.vercel.origin_secret' => null]);

    $this->artisan('app:check-hosting')->assertSuccessful();
});

it('is the first thing the hosted start runs', function () {
    $commands = array_values(preg_grep('/^php artisan/', file(base_path('docker/start.sh'), FILE_IGNORE_NEW_LINES)));

    expect($commands[0])->toBe('php artisan app:check-hosting')
        ->and(file_get_contents(base_path('docker/start.sh')))->toContain("\nset -e\n");
});
