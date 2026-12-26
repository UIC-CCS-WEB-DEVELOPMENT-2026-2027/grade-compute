<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;

/**
 * The `throttle` middleware (spec/api.md §3): Laravel's, except that a try is
 * counted before it is let through, and refused if that count is over the limit.
 * Laravel looks at the count, then adds to it, so tries sent at the same moment
 * could all see room for one more.
 *
 * A limit with after() counts only some answers (the wrong sign-ins): its try is
 * counted first too, and given back when the answer isn't one of those. after()'s
 * callback also gets the number of the try, so it can tell when the limit is reached.
 */
class CountTriesFirst extends ThrottleRequests
{
    /**
     * @param  Request  $request
     */
    protected function handleRequest($request, Closure $next, array $limits)
    {
        $limits = collect($limits);

        // A try that is refused here isn't counted, so it doesn't use up another limit.
        $this->refuse($request, $limits->filter(
            fn (object $limit) => (int) $this->limiter->attempts($limit->key) >= $limit->maxAttempts
        ));
        $tries = $limits->mapWithKeys(fn (object $limit) => [$limit->key => $this->count($limit->key, $limit->decaySeconds)]);
        $this->refuse($request, $limits->filter(fn (object $limit) => $tries[$limit->key] > $limit->maxAttempts));

        $response = $next($request);

        foreach ($limits as $limit) {
            if ($limit->afterCallback && ! ($limit->afterCallback)($response, $tries[$limit->key])) {
                $this->store()->decrement($this->limiter->cleanRateLimiterKey($limit->key));
            }
            if (! $this->isSignIn($request)) {
                $response = $this->addHeaders(
                    $response,
                    $limit->maxAttempts,
                    $this->calculateRemainingAttempts($limit->key, $limit->maxAttempts)
                );
            }
        }

        return $response;
    }

    /**
     * Counts one try and returns how many there are now. The store adds one in a
     * single step, so no two tries get the same number. The count ends by itself
     * after the limit's time; the timer beside it says when that is.
     */
    private function count(string $key, int $seconds): int
    {
        $key = $this->limiter->cleanRateLimiterKey($key);
        $this->store()->add($key.':timer', $this->availableAt($seconds), $seconds);
        $this->store()->add($key, 0, $seconds);

        return (int) $this->store()->increment($key);
    }

    /**
     * Answers 429 if any of these limits is used up, with the longest of their
     * waits: that is when the next try can work.
     *
     * @param  Collection<int, object>  $used
     */
    private function refuse(Request $request, Collection $used): void
    {
        $limit = $used->sortByDesc(fn (object $limit) => $this->getTimeUntilNextRetry($limit->key))->first();
        if ($limit === null) {
            return;
        }

        throw $this->isSignIn($request)
            ? new ThrottleRequestsException('Too Many Attempts.', null, [
                'Retry-After' => max(1, $this->getTimeUntilNextRetry($limit->key)),
            ])
            : $this->buildException($request, $limit->key, $limit->maxAttempts);
    }

    /** The answers to a sign-in don't say how many tries are left (spec/api.md §3). */
    private function isSignIn(Request $request): bool
    {
        return $request->is('api/login');
    }

    /** The store Laravel's rate limiter uses. */
    private function store()
    {
        return Cache::store(config('cache.limiter'));
    }
}
