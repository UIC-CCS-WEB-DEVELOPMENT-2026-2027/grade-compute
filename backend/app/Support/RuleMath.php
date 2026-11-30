<?php

namespace App\Support;

/**
 * The rule maths of spec/grading-rules.md §4, as frontend/src/lib/rules.js does it,
 * so the API refuses a rule the editor wouldn't make. A rule's `criteria` is a tree
 * of `{id, name, weight, children}`, each weight a fraction of its parent.
 *
 * Shares are integer hundredths of a percent (10000 = 100%).
 */
class RuleMath
{
    public const TOTAL_SHARE = 10000;

    public const MIN_SHARE = 100;

    public const MAX_CRITERIA_PER_LEVEL = 8;

    public const MAX_DEPTH = 3;

    public const MAX_NAME_LENGTH = 30;

    /** The tree's root, named as the editor names it in its messages. */
    public const ROOT_NAME = 'Grade';

    /**
     * The editor's first error for these criteria (validateTree), or null.
     *
     * @param  array<mixed>  $criteria
     */
    public static function error(array $criteria): ?string
    {
        if ($criteria === []) {
            return 'Add at least one criterion.';
        }
        $seenIds = [];

        return self::checkLevel(self::ROOT_NAME, $criteria, 0, $seenIds);
    }

    /**
     * Each leaf's share of the whole grade as a fraction, apportioned per level by
     * largest remainder with ties to the leftmost (getEffectiveShares).
     *
     * @param  array<mixed>  $criteria
     * @return array<string, float>
     */
    public static function effectiveMultipliers(array $criteria): array
    {
        $multipliers = [];
        self::apportion($criteria, self::TOTAL_SHARE, $multipliers);

        return $multipliers;
    }

    /**
     * Whether the multipliers sent are the tree's: the same leaves, the same shares.
     *
     * @param  array<mixed>  $criteria
     * @param  array<mixed>  $sent
     */
    public static function multipliersMatch(array $criteria, array $sent): bool
    {
        $expected = self::effectiveMultipliers($criteria);
        if (count($sent) !== count($expected)) {
            return false;
        }
        foreach ($expected as $leafId => $fraction) {
            $value = $sent[$leafId] ?? null;
            if (! is_numeric($value) || abs((float) $value - $fraction) > 1e-9) {
                return false;
            }
        }

        return true;
    }

    /** A weight as a share, or null if it isn't a number. */
    private static function share(mixed $weight): ?int
    {
        return is_numeric($weight) ? (int) round((float) $weight * self::TOTAL_SHARE) : null;
    }

    /**
     * @param  array<mixed>  $children
     * @param  array<string, true>  $seenIds
     */
    private static function checkLevel(string $parentName, array $children, int $depth, array &$seenIds): ?string
    {
        if ($children === []) {
            return null;
        }
        if ($depth >= self::MAX_DEPTH) {
            return 'Criteria can only be nested '.self::MAX_DEPTH.' levels deep.';
        }
        if (count($children) > self::MAX_CRITERIA_PER_LEVEL) {
            return 'A level can have at most '.self::MAX_CRITERIA_PER_LEVEL.' criteria.';
        }

        $total = 0;
        $names = [];
        foreach ($children as $child) {
            if (! is_array($child) || ! isset($child['id']) || ! is_scalar($child['id']) || (string) $child['id'] === ''
                || ! isset($child['name']) || ! is_string($child['name'])
                || self::share($child['weight'] ?? null) === null
                || ! is_array($child['children'] ?? [])) {
                return 'Each criterion needs an id, a name, a weight and its sub-criteria.';
            }
            $total += self::share($child['weight']);
        }
        if ($total !== self::TOTAL_SHARE) {
            return "The criteria in $parentName must add up to 100%.";
        }

        foreach ($children as $child) {
            $id = (string) $child['id'];
            $name = trim($child['name']);
            if (isset($seenIds[$id])) {
                return 'Two criteria share the same id.';
            }
            $seenIds[$id] = true;
            if (self::share($child['weight']) < self::MIN_SHARE) {
                return "$name must be at least 1%.";
            }
            if ($name === '') {
                return 'Enter a name.';
            }
            if (mb_strlen($name) > self::MAX_NAME_LENGTH) {
                return 'Names can be at most '.self::MAX_NAME_LENGTH.' characters.';
            }
            if (isset($names[mb_strtolower($name)])) {
                return "\"$name\" is already used in this level.";
            }
            $names[mb_strtolower($name)] = true;

            $error = self::checkLevel($name, $child['children'] ?? [], $depth + 1, $seenIds);
            if ($error !== null) {
                return $error;
            }
        }

        return null;
    }

    /**
     * @param  array<mixed>  $children
     * @param  array<string, float>  $multipliers
     */
    private static function apportion(array $children, int $parentShare, array &$multipliers): void
    {
        $parts = [];
        $given = 0;
        foreach (array_values($children) as $index => $child) {
            $exact = $parentShare * self::share($child['weight']);
            $units = intdiv($exact, self::TOTAL_SHARE);
            $parts[] = ['child' => $child, 'index' => $index, 'units' => $units, 'remainder' => $exact % self::TOTAL_SHARE];
            $given += $units;
        }

        $leftover = $parentShare - $given;
        $order = $parts;
        usort($order, fn ($a, $b) => [$b['remainder'], $a['index']] <=> [$a['remainder'], $b['index']]);
        foreach ($order as $part) {
            if ($leftover <= 0) {
                break;
            }
            $parts[$part['index']]['units']++;
            $leftover--;
        }

        foreach ($parts as $part) {
            $grandchildren = $part['child']['children'] ?? [];
            if ($grandchildren === []) {
                $multipliers[(string) $part['child']['id']] = $part['units'] / self::TOTAL_SHARE;
            } else {
                self::apportion($grandchildren, $part['units'], $multipliers);
            }
        }
    }
}
