<?php

namespace App\Http\Controllers;

use App\Http\Requests\Enrolment\UpdateTermPlanRequest;
use App\Models\Enrolment;
use App\Models\TermPlan;
use Illuminate\Http\JsonResponse;

/**
 * PATCH /api/enrolments/{enrolment}/terms/{term} (spec/api.md §5.4): one term's
 * targets and sandbox settings. Only the fields sent change, as the browser's
 * updateSandboxSettings does (frontend/src/lib/sandbox.js): a criterion's
 * `upcoming` and `expected` merge into what's saved, and a draft score sent as
 * null is removed.
 */
class TermPlanController extends Controller
{
    public function update(UpdateTermPlanRequest $request, Enrolment $enrolment, string $term): JsonResponse
    {
        $data = $request->validated();
        $plan = $enrolment->termPlans()->firstOrNew(['term' => $term]);

        foreach (['desiredFinalGrade' => 'desired_final_grade', 'sandboxDesiredFinalGrade' => 'sandbox_desired_final_grade'] as $field => $column) {
            if (array_key_exists($field, $data)) {
                $plan->{$column} = $data[$field];
            }
        }
        if (array_key_exists('criteria', $data)) {
            $criteria = $plan->criteria ?? [];
            foreach ($data['criteria'] as $leafId => $values) {
                $criteria[$leafId] = array_replace($criteria[$leafId] ?? [], $values);
            }
            $plan->criteria = $criteria;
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

        return response()->json(['data' => self::plan($plan)]);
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
            'criteria' => $plan->criteria,
            'draftScores' => $plan->draft_scores,
        ];
    }
}
