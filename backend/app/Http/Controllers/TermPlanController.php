<?php

namespace App\Http\Controllers;

use App\Http\Requests\Enrolment\UpdateTermPlanRequest;
use App\Models\Enrolment;
use App\Models\TermPlan;
use App\Support\StudentEdits;
use Illuminate\Http\JsonResponse;

/**
 * PATCH /api/enrolments/{enrolment}/terms/{term} (spec/api.md §5.4): one term's
 * targets and sandbox settings. Only the fields sent change, as the browser's
 * updateSandboxSettings does (frontend/src/lib/sandbox.js): a criterion's
 * `upcoming` and `expected` merge into what's saved, and a draft score sent as
 * null is removed. A new sandbox target stops following the goal for the course
 * unless followsGoal is sent with it (T-JM-214).
 */
class TermPlanController extends Controller
{
    public function update(UpdateTermPlanRequest $request, Enrolment $enrolment, string $term): JsonResponse
    {
        $plan = StudentEdits::whileOpen($enrolment, fn () => self::save($request, $enrolment, $term), $term);

        return response()->json(['data' => self::plan($plan)]);
    }

    private static function save(UpdateTermPlanRequest $request, Enrolment $enrolment, string $term): TermPlan
    {
        $data = $request->validated();
        /** @var TermPlan $plan */
        $plan = $enrolment->termPlans()->firstOrNew(['term' => $term]);
        if (self::cameTooLate($plan, $data['goalChange'] ?? null)) {
            return $plan;
        }

        foreach (['desiredFinalGrade' => 'desired_final_grade', 'sandboxDesiredFinalGrade' => 'sandbox_desired_final_grade'] as $field => $column) {
            if (array_key_exists($field, $data)) {
                $plan->{$column} = $data[$field];
            }
        }
        if (array_key_exists('sandboxDesiredFinalGrade', $data) || array_key_exists('followsGoal', $data)) {
            $plan->follows_goal = (bool) ($data['followsGoal'] ?? false);
        }
        if (array_key_exists('goalChange', $data)) {
            $plan->goal_change = $data['goalChange'];
        }
        if (array_key_exists('criteria', $data)) {
            $criteria = $plan->criteria ?? [];
            foreach ($data['criteria'] as $leafId => $values) {
                $criteria[$leafId] = array_replace($criteria[$leafId] ?? [], $values);
            }
            // A criterion the class's rule no longer has goes with the next save.
            $leaves = $enrolment->schoolClass->computationRule->leafIds();
            $plan->criteria = array_intersect_key($criteria, array_flip($leaves));
        }
        if ($request->has('draftScores')) {
            $drafts = $plan->draft_scores ?? [];
            foreach ($request->input('draftScores') as $taskId => $text) {
                if ($text === null) {
                    unset($drafts[$taskId]);
                } else {
                    $drafts[$taskId] = $text;
                }
            }
            $plan->draft_scores = $drafts === [] ? null : $drafts;
        }
        $plan->save();

        return $plan;
    }

    /**
     * Whether a final term would move a target that isn't what the browser read
     * any more: the student typed one or changed the goal since, or another tab
     * moved it first.
     *
     * @param  array<string, mixed>|null  $change
     */
    private static function cameTooLate(TermPlan $plan, ?array $change): bool
    {
        return $change !== null && $change['answer'] === 'followed' && (
            ! $plan->follows_goal
            || (float) $plan->sandbox_desired_final_grade !== (float) $change['from']
            || ($plan->goal_change['changeId'] ?? null) === (int) $change['changeId']
        );
    }

    /**
     * @return array<string, mixed>
     */
    private static function plan(TermPlan $plan): array
    {
        return [
            'term' => $plan->term,
            'desiredFinalGrade' => $plan->desired_final_grade === null ? null : $plan->desired_final_grade + 0,
            'sandboxDesiredFinalGrade' => $plan->sandbox_desired_final_grade === null ? null : $plan->sandbox_desired_final_grade + 0,
            'followsGoal' => (bool) $plan->follows_goal,
            'goalChange' => $plan->goal_change,
            'criteria' => $plan->criteria,
            'draftScores' => $plan->draft_scores,
        ];
    }
}
