<?php

namespace App\Http\Controllers;

use App\Http\Requests\Qa\FinishQaTaskRequest;
use App\Models\QaTester;
use App\Support\Qa\QaProgress;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The QA task panel's routes (F25, spec/api.md §5.9), for QA testers on the test
 * site only (the `qa` middleware). Each answers the tester's state.
 */
class QaTaskController extends Controller
{
    /** GET /api/qa/task */
    public function show(Request $request): JsonResponse
    {
        return $this->state($this->tester($request));
    }

    /** POST /api/qa/task/next */
    public function next(Request $request): JsonResponse
    {
        $tester = $this->tester($request);
        QaProgress::next($tester);

        return $this->state($tester);
    }

    /** POST /api/qa/task/part: the open task's next part */
    public function part(Request $request): JsonResponse
    {
        $tester = $this->tester($request);
        QaProgress::nextPart($tester);

        return $this->state($tester);
    }

    /** POST /api/qa/task/steps */
    public function steps(Request $request): JsonResponse
    {
        $tester = $this->tester($request);
        QaProgress::showSteps($tester);

        return $this->state($tester);
    }

    /** POST /api/qa/task/done */
    public function done(FinishQaTaskRequest $request): JsonResponse
    {
        return $this->finish($request, 'done');
    }

    /** POST /api/qa/task/skip */
    public function skip(FinishQaTaskRequest $request): JsonResponse
    {
        return $this->finish($request, 'skipped');
    }

    private function finish(FinishQaTaskRequest $request, string $status): JsonResponse
    {
        $tester = $this->tester($request);
        QaProgress::finish($tester, $status, $request->validated($request->field()));

        return $this->state($tester);
    }

    private function tester(Request $request): QaTester
    {
        return QaTester::findOrFail($request->user()->qa_tester_id);
    }

    private function state(QaTester $tester): JsonResponse
    {
        return response()->json(['data' => QaProgress::state($tester)]);
    }
}
