<?php

// Tries sent at the same moment can't pass a limit (spec/api.md §3;
// App\Http\Middleware\CountTriesFirst).

use App\Http\Middleware\CountTriesFirst;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;

uses(RefreshDatabase::class);

beforeEach(function () {
    // The hosted app's store.
    config(['cache.limiter' => 'database']);
    app()->forgetInstance(Illuminate\Cache\RateLimiter::class);
    RateLimiter::clearResolvedInstances();
    RateLimiter::for('tries', fn () => Limit::perMinute(3)->by('someone'));

    $this->let = 0;
    // One request; `during` runs while it is being answered, as others arriving then would.
    $this->send = function (?Closure $during = null, int $status = 200) {
        app(CountTriesFirst::class)->handle(Request::create('/api/anything'), function () use ($during, $status) {
            $this->let++;
            $during && $during();

            return response('', $status);
        }, 'tries');
    };
});

it('lets through only as many as the limit, when each comes while the last is answered', function () {
    $refused = 0;
    $next = function (int $left) use (&$next, &$refused) {
        if ($left === 0) {
            return;
        }
        try {
            ($this->send)(fn () => $next($left - 1));
        } catch (ThrottleRequestsException) {
            $refused++;
        }
    };
    $next(8);

    expect($this->let)->toBe(3)->and($refused)->toBe(1);
});

it('refuses a try that finds room but is counted after the others took it', function () {
    // The count this request reads, then the others' tries, then its own.
    $limiter = new class(app('cache')->store('database')) extends Illuminate\Cache\RateLimiter
    {
        public function attempts($key)
        {
            $seen = parent::attempts($key);
            $key = $this->cleanRateLimiterKey($key);
            $this->cache->add($key, 0, 60);
            $this->cache->increment($key, 3);

            return $seen;
        }
    };
    $limiter->for('tries', fn () => Limit::perMinute(3)->by('someone'));

    expect(fn () => (new CountTriesFirst($limiter))->handle(
        Request::create('/api/anything'), fn () => $this->let++, 'tries'
    ))->toThrow(ThrottleRequestsException::class);
    expect($this->let)->toBe(0);
});

it('starts again once the time is over', function () {
    foreach (range(1, 3) as $n) {
        ($this->send)();
    }
    expect(fn () => ($this->send)())->toThrow(ThrottleRequestsException::class);

    $this->travel(61)->seconds();
    ($this->send)();
    expect($this->let)->toBe(4);
});

it('gives a try back when the limit doesn\'t count its answer', function () {
    RateLimiter::for('tries', fn () => Limit::perMinute(2)->by('someone')
        ->after(fn ($response) => $response->getStatusCode() === 422));

    foreach (range(1, 5) as $n) {
        ($this->send)();
    }
    ($this->send)(status: 422);
    ($this->send)(status: 422);
    expect(fn () => ($this->send)())->toThrow(ThrottleRequestsException::class)
        ->and($this->let)->toBe(7);
});

it('is what every limited address uses', function () {
    expect(app('router')->getMiddleware()['throttle'])->toBe(CountTriesFirst::class);
});
