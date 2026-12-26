<?php

namespace App\Http\Controllers;

use App\Http\Requests\Enrolment\StoreScoreQuestionRequest;
use App\Http\Resources\ScoreQuestionResource;
use App\Models\Enrolment;
use App\Models\Task;
use App\Support\GradeStatus;
use App\Support\StudentEdits;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/**
 * A student's questions about their scores (spec/api.md §5.10, spec/features.md F28).
 */
class ScoreQuestionController extends Controller
{
    public const ALREADY_ASKED = 'You already have a question about this score.';

    /** GET /api/enrolments/{enrolment}/questions, newest first */
    public function index(Enrolment $enrolment): AnonymousResourceCollection
    {
        Gate::authorize('update', $enrolment);

        return ScoreQuestionResource::collection(
            $enrolment->scoreQuestions()->with(ScoreQuestionResource::RELATIONS)->latest('id')->get(),
        );
    }

    /**
     * POST /api/enrolments/{enrolment}/tasks/{task}/questions: the question with
     * its files, or neither. The class is held meanwhile, so two at once can't
     * both be the task's open question, and its grades can't move on in between.
     */
    public function store(StoreScoreQuestionRequest $request, Enrolment $enrolment, Task $task): JsonResponse
    {
        $question = DB::transaction(function () use ($request, $enrolment, $task) {
            GradeStatus::ensureOpen($enrolment->schoolClass, StudentEdits::FINALIZED);
            $hasOpenQuestion = $enrolment->scoreQuestions()
                ->where('task_id', $task->id)->whereNull('replied_at')->exists();
            abort_if($hasOpenQuestion, 409, self::ALREADY_ASKED);
            $included = $request->boolean('includeScore')
                ? $enrolment->scores()->where('task_id', $task->id)->value('student_reported_score')
                : null;
            // The professor may have lowered the maximum just now (T-JM-165).
            $max = (int) Task::whereKey($task->id)->value('max_score');
            if ($included !== null && $included > $max) {
                throw ValidationException::withMessages([
                    'includeScore' => "Your score is above the new maximum of $max. Check it.",
                ]);
            }

            $question = $enrolment->scoreQuestions()->create([
                'task_id' => $task->id,
                'details' => $request->validated('details'),
                'included_score' => $included,
            ]);
            $question->files()->createMany($request->evidence());

            return $question;
        });

        return ScoreQuestionResource::make($question->load(ScoreQuestionResource::RELATIONS))
            ->response()->setStatusCode(201);
    }
}
