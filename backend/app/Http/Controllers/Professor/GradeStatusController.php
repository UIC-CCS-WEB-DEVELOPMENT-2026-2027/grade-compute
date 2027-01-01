<?php

namespace App\Http\Controllers\Professor;

use App\Http\Controllers\Controller;
use App\Http\Requests\Professor\ReleaseGradesRequest;
use App\Http\Requests\Professor\ReopenGradesRequest;
use App\Models\GradeStatusChange;
use App\Models\SchoolClass;
use App\Support\GradeStatus;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/**
 * A class's final grades (spec/api.md §5.10, spec/roles/professor.md §15): where
 * they are, what is still missing, and the professor's three moves, of one term
 * or of every shown term. Each answers the class's grades as they are after it.
 */
class GradeStatusController extends Controller
{
    /** GET /api/classes/{class}/grades */
    public function show(SchoolClass $class): JsonResponse
    {
        Gate::authorize('update', $class);

        return $this->answer($class);
    }

    /** POST /api/classes/{class}/grades/{term}/release, or without {term} */
    public function release(ReleaseGradesRequest $request, SchoolClass $class, ?string $term = null): JsonResponse
    {
        GradeStatus::release($class, $request->user(), $request->validated('reviewUntil'), $term);

        return $this->answer($class);
    }

    /** POST /api/classes/{class}/grades/{term}/finalize, or without {term} */
    public function finalize(Request $request, SchoolClass $class, ?string $term = null): JsonResponse
    {
        Gate::authorize('update', $class);
        GradeStatus::finalize($class, $request->user(), $term);

        return $this->answer($class);
    }

    /** POST /api/classes/{class}/grades/{term}/reopen, or without {term} */
    public function reopen(ReopenGradesRequest $request, SchoolClass $class, ?string $term = null): JsonResponse
    {
        GradeStatus::reopen($class, $request->user(), $request->validated('reason'), $term);

        return $this->answer($class);
    }

    private function answer(SchoolClass $class): JsonResponse
    {
        $class->load(['computationRule', 'termGrades', 'gradeStatusChanges.changer']);
        $missing = GradeStatus::missingScores($class);

        return response()->json(['data' => [
            'status' => $class->grade_status,
            'releasedAt' => $class->released_at?->toJSON(),
            'reviewUntil' => $class->review_until?->toDateString(),
            'finalizedAt' => $class->finalized_at?->toJSON(),
            'missingScores' => $missing,
            'history' => $class->gradeStatusChanges->map(fn (GradeStatusChange $change) => [
                'term' => $change->term,
                'from' => $change->from_status,
                'to' => $change->to_status,
                'reason' => $change->reason,
                'changedBy' => $change->changer?->name,
                'changedAt' => $change->created_at?->toJSON(),
            ])->values(),
            'unacknowledgedQuestions' => GradeStatus::unacknowledgedQuestions($class),
            'unansweredQuestions' => GradeStatus::unansweredQuestions($class),
            'terms' => array_map(fn (string $term) => [
                'term' => $term,
                'status' => $class->gradeStatusOf($term),
                ...$class->termDates($term),
                'missingScores' => array_values(array_filter($missing, fn (array $task) => $task['term'] === $term)),
                'hasScores' => GradeStatus::hasScores($class, $term),
                'unacknowledgedQuestions' => GradeStatus::unacknowledgedQuestions($class, $term),
                'unansweredQuestions' => GradeStatus::unansweredQuestions($class, $term),
            ], $class->terms()),
        ]]);
    }
}
