<?php

// Naming the browser and device of a session (spec/api.md §5.2).

use App\Support\UserAgent;

it('names the browser and the device', function (?string $userAgent, string $browser, string $device) {
    expect(UserAgent::describe($userAgent))->toBe(['browser' => $browser, 'device' => $device]);
})->with([
    'Chrome on Windows' => [
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Chrome', 'Windows',
    ],
    'Edge on Windows' => [
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
        'Edge', 'Windows',
    ],
    'Safari on an iPhone' => [
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
        'Safari', 'iPhone',
    ],
    'Chrome on an iPad' => [
        'Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
        'Chrome', 'iPad',
    ],
    'Samsung Internet on Android' => [
        'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
        'Samsung Internet', 'Android',
    ],
    'Firefox on a Mac' => [
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.6; rv:132.0) Gecko/20100101 Firefox/132.0',
        'Firefox', 'Mac',
    ],
    'Opera on Linux' => [
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 OPR/115.0.0.0',
        'Opera', 'Linux',
    ],
    'Chrome on a Chromebook' => [
        'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Chrome', 'Chromebook',
    ],
    'a script' => ['curl/8.9.1', 'Unknown browser', 'Unknown device'],
    'no header' => [null, 'Unknown browser', 'Unknown device'],
]);
