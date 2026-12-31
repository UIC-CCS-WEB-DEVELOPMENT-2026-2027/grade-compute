<?php

namespace App\Support;

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\Task;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Moves a student's own subject to another grading rule (F7, T-JM-191). The student
 * says where the tasks of each criterion go; the rule and the tasks change together
 * or not at all, and no task or score is deleted. Targets and draft scores stay. The
 * upcoming tasks and expected percentages belong to the old criteria, so they go.
 */
class RuleChange
{
    public const PROFESSORS_RULE = "Your professor chooses this class's rule.";

    public const CHANGED = 'The tasks changed since you opened this. Look at the change again.';

    /**
     * Comes before the criterion of tasks set aside when the new rule has one with the
     * same id, so they don't count there. A criterion's id starts with a letter
     * (RuleMath), so no rule can have it.
     */
    private const SET_ASIDE = '~';

    /** A professor's class follows its professor's rule (403). */
    public static function ensureOwnSubject(Enrolment $enrolment): void
    {
        abort_if($enrolment->schoolClass->professor_id !== null, 403, self::PROFESSORS_RULE);
    }

    /**
     * What ChangeRuleRequest checked is checked again once the student and the class
     * are held: the rule or the tasks may have changed in another tab.
     *
     * @param  array<array-key, mixed>  $moves  the new criterion's id, or null (not counted), by the id its tasks have now
     *
     * @throws ValidationException
     */
    public static function apply(Enrolment $enrolment, User $student, int $ruleId, array $moves): void
    {
        DB::transaction(function () use ($enrolment, $student, $ruleId, $moves) {
            $student->hold();
            StudentEdits::whileOpen($enrolment, function () use ($enrolment, $student, $ruleId, $moves) {
                self::ensureOwnSubject($enrolment);
                if (! StudentSubjects::canUseRule($student, $ruleId)) {
                    throw ValidationException::withMessages(['computationRuleId' => StudentSubjects::CHOOSE_RULE]);
                }
                $leaves = ComputationRule::findOrFail($ruleId)->leafIds();
                $tasks = $enrolment->taskQuery()->lockForUpdate()->get(['id', 'criterion_key'])->groupBy('criterion_key');
                self::checkMoves($moves, $tasks->keys()->map(fn ($key) => (string) $key)->all(), $leaves);

                $enrolment->schoolClass->update(['computation_rule_id' => $ruleId]);
                // By their ids, so two criteria can trade places.
                foreach ($tasks as $key => $group) {
                    $newKey = $moves[$key] ?? self::setAside((string) $key, $leaves);
                    if ($newKey !== (string) $key) {
                        Task::whereKey($group->modelKeys())->update(['criterion_key' => $newKey]);
                    }
                }
                $enrolment->termPlans()->update(['criteria' => null]);
            });
        });
    }

    /**
     * One move for each criterion that has tasks, to a criterion of the new rule or to none.
     *
     * @param  array<array-key, mixed>  $moves
     * @param  list<string>  $keys
     * @param  list<string>  $leaves
     */
    private static function checkMoves(array $moves, array $keys, array $leaves): void
    {
        $sent = array_map('strval', array_keys($moves));
        sort($sent);
        sort($keys);
        $known = fn (mixed $target) => $target === null || in_array($target, $leaves, true);
        if ($sent !== $keys || ! collect($moves)->every($known)) {
            throw ValidationException::withMessages(['moves' => self::CHANGED]);
        }
    }

    /**
     * Where tasks that don't count stay: under the id they have, unless the new rule has it too.
     *
     * @param  list<string>  $leaves
     */
    private static function setAside(string $key, array $leaves): string
    {
        return in_array($key, $leaves, true) ? substr(self::SET_ASIDE.$key, 0, RuleMath::MAX_ID_LENGTH) : $key;
    }
}
