<?php

namespace App\Support;

/**
 * Names the browser and the device in a User-Agent header, for the Settings
 * sessions list (spec/api.md §5.2). A short list of the common ones, so no
 * parser package is needed; anything else is "Unknown browser" or "Unknown
 * device".
 */
class UserAgent
{
    /**
     * Browsers, checked in order: Edge, Opera and Samsung Internet also say
     * "Chrome", and Chrome also says "Safari".
     */
    public const BROWSERS = [
        'Edg/' => 'Edge',
        'OPR/' => 'Opera',
        'SamsungBrowser/' => 'Samsung Internet',
        'Firefox/' => 'Firefox',
        'FxiOS/' => 'Firefox',
        'CriOS/' => 'Chrome',
        'Chrome/' => 'Chrome',
        'Safari/' => 'Safari',
    ];

    /** Devices, checked in order: iPhone and iPad also say "Mac OS X", Android says "Linux". */
    public const DEVICES = [
        'iPhone' => 'iPhone',
        'iPad' => 'iPad',
        'Android' => 'Android',
        'CrOS' => 'Chromebook',
        'Windows' => 'Windows',
        'Macintosh' => 'Mac',
        'Linux' => 'Linux',
    ];

    /**
     * @return array{browser: string, device: string}
     */
    public static function describe(?string $userAgent): array
    {
        return [
            'browser' => self::firstMatch($userAgent, self::BROWSERS) ?? 'Unknown browser',
            'device' => self::firstMatch($userAgent, self::DEVICES) ?? 'Unknown device',
        ];
    }

    /**
     * @param  array<string, string>  $names
     */
    private static function firstMatch(?string $userAgent, array $names): ?string
    {
        foreach ($names as $needle => $name) {
            if ($userAgent !== null && str_contains($userAgent, $needle)) {
                return $name;
            }
        }

        return null;
    }
}
