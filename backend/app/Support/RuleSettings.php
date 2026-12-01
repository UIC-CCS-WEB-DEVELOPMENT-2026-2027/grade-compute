<?php

namespace App\Support;

/**
 * A rule's settings for every school level (spec/grading-rules.md §4, "Rule
 * settings", T-JM-63), checked as the rule editor checks them
 * (frontend/src/lib/ruleSettings.js validateRuleSettings), with its messages.
 * The browser applies them; the API only stores what passes. A rule with no
 * settings (null) grades as before.
 */
class RuleSettings
{
    /** Today's behaviour: a missing setting means its default. */
    public const DEFAULTS = [
        'conversion' => 'none',
        'conversionBase' => null,
        'conversionTable' => [],
        'componentTotals' => false,
        'emptyTasks' => 'skip',
        'rounding' => 'none',
        'passingGrade' => 75,
        'gradeScale' => [],
        'descriptors' => [],
    ];

    public const CONVERSIONS = ['none', 'linear', 'table'];

    public const EMPTY_TASKS = ['skip', 'zero'];

    public const ROUNDINGS = ['none', 'whole'];

    /** The most rows a table may have. */
    public const MAX_ROWS = ['conversionTable' => 200, 'gradeScale' => 50, 'descriptors' => 20];

    /** The longest text of a grade scale's value and a descriptor's word. */
    public const MAX_TEXT = ['gradeScale' => 10, 'descriptors' => 30];

    /**
     * The settings with every default filled in, only the known ones, or null
     * for none.
     *
     * @param  array<string, mixed>|null  $settings
     * @return array<string, mixed>|null
     */
    public static function normalize(?array $settings): ?array
    {
        if ($settings === null) {
            return null;
        }
        $settings = [...self::DEFAULTS, ...array_intersect_key($settings, self::DEFAULTS)];
        if ($settings['conversion'] !== 'linear') {
            $settings['conversionBase'] = null;
        }
        if ($settings['conversion'] !== 'table') {
            $settings['conversionTable'] = [];
        }
        $settings['conversionTable'] = self::rows($settings['conversionTable'], 'grade');
        $settings['gradeScale'] = self::rows($settings['gradeScale'], 'value');
        $settings['descriptors'] = self::rows($settings['descriptors'], 'label');

        return $settings;
    }

    /**
     * One message per setting that isn't valid, by its name.
     *
     * @param  mixed  $settings
     * @return array<string, string>
     */
    public static function errors($settings): array
    {
        if ($settings === null) {
            return [];
        }
        if (! is_array($settings)) {
            return ['settings' => 'The settings must be a list of named values.'];
        }
        $settings = [...self::DEFAULTS, ...$settings];
        $errors = [];
        if (! in_array($settings['conversion'], self::CONVERSIONS, true)) {
            $errors['conversion'] = 'Choose a conversion.';
        }
        if ($settings['conversion'] === 'linear' && ! self::numberIn($settings['conversionBase'], 0, 99)) {
            $errors['conversionBase'] = 'Enter a base from 0 to 99.';
        }
        if ($settings['conversion'] === 'table') {
            $rows = $settings['conversionTable'];
            if (! is_array($rows) || $rows === []) {
                $errors['conversionTable'] = "Add the table's rows, starting from 0.";
            } elseif (! self::rowsInOrder($rows, 'conversionTable')
                || ! collect($rows)->every(fn ($row) => self::numberIn($row['grade'] ?? null, 0, 100))) {
                $errors['conversionTable'] = 'Each row starts above the one before it, from 0 to 100.';
            }
        }
        if (! is_bool($settings['componentTotals'])) {
            $errors['componentTotals'] = 'Choose whether criteria add up their scores.';
        }
        if (! in_array($settings['emptyTasks'], self::EMPTY_TASKS, true)) {
            $errors['emptyTasks'] = 'Choose how empty tasks count.';
        }
        if (! in_array($settings['rounding'], self::ROUNDINGS, true)) {
            $errors['rounding'] = 'Choose a rounding.';
        }
        if (! self::numberIn($settings['passingGrade'], 0, 100)) {
            $errors['passingGrade'] = 'Enter a passing grade from 0 to 100.';
        }
        foreach (['gradeScale' => ['value', 'Give each row a value, and start the first row at 0.'],
            'descriptors' => ['label', 'Give each row a word, and start the first row at 0.']] as $name => [$text, $message]) {
            $rows = $settings[$name];
            if (! is_array($rows)) {
                $errors[$name] = $message;
            } elseif ($rows !== [] && (! self::rowsInOrder($rows, $name) || ! collect($rows)->every(
                fn ($row) => is_string($row[$text] ?? null) && trim($row[$text]) !== '' && mb_strlen(trim($row[$text])) <= self::MAX_TEXT[$name],
            ))) {
                $errors[$name] = $message;
            }
        }

        return $errors;
    }

    /** Rows that start at 0 and go up, each within 0–100, and not too many. */
    private static function rowsInOrder(array $rows, string $name): bool
    {
        if (count($rows) > self::MAX_ROWS[$name] || ! array_is_list($rows)) {
            return false;
        }
        $previous = null;
        foreach ($rows as $index => $row) {
            $min = is_array($row) ? ($row['min'] ?? null) : null;
            if (! self::numberIn($min, 0, 100) || ($index === 0 && $min != 0) || ($previous !== null && $min <= $previous)) {
                return false;
            }
            $previous = $min;
        }

        return true;
    }

    private static function numberIn($value, float $low, float $high): bool
    {
        return (is_int($value) || is_float($value)) && is_finite((float) $value) && $value >= $low && $value <= $high;
    }

    /**
     * Each row as { min, <value> } only, its text trimmed.
     *
     * @return list<array<string, mixed>>
     */
    private static function rows(array $rows, string $value): array
    {
        return array_map(fn (array $row) => [
            'min' => $row['min'],
            $value => is_string($row[$value]) ? trim($row[$value]) : $row[$value],
        ], array_values($rows));
    }
}
