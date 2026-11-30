<?php

namespace App\Support;

/**
 * A score typed as text (spec/grading-rules.md §4, score-entry validation, and
 * frontend/src/lib/scores.js validateScore): digits only, from 0 to the task's
 * maximum, with no more digits than the maximum has. Scores are whole numbers
 * (spec/data-model.md §5, `scores`), so a decimal point isn't accepted here.
 */
class ScoreText
{
    /** An empty text means no score. */
    public static function isValid(string $text, int $maxScore): bool
    {
        if ($text === '') {
            return true;
        }

        return preg_match('/^\d+$/', $text) === 1
            && strlen($text) <= strlen((string) $maxScore)
            && (int) $text <= $maxScore;
    }

    /** The message for a score that isn't valid, as the sandbox words it. */
    public static function message(int $maxScore): string
    {
        return "Enter a score between 0 and $maxScore.";
    }
}
