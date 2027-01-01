<?php

namespace App\Http\Controllers\Professor;

use App\Http\Controllers\Controller;
use App\Http\Requests\Professor\ReplyToQuestionRequest;
use App\Http\Resources\ScoreQuestionResource;
use App\Models\SchoolClass;
use App\Models\ScoreQuestion;
use App\Support\GradeStatus;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

/**
 * The questions a class's students sent about their scores, and the professor's
 * answers (spec/api.md §5.10, spec/roles/professor.md §16).
 */
class ClassQuestionController extends Controller
{
    public const ALREADY_REPLIED = 'You already replied to this question.';

    public const LEFT = 'This student is no longer in this class.';

    /** GET /api/classes/{class}/questions: those not acknowledged first, then the newest */
    public function index(SchoolClass $class): AnonymousResourceCollection
    {
        Gate::authorize('update', $class);

        $questions = $class->scoreQuestions()->with(ScoreQuestionResource::RELATIONS)->get()
            ->sortBy([
                fn (ScoreQuestion $a, ScoreQuestion $b) => ($a->acknowledged_at !== null) <=> ($b->acknowledged_at !== null),
                fn (ScoreQuestion $a, ScoreQuestion $b) => $b->id <=> $a->id,
            ])
            ->values();

        return ScoreQuestionResource::collection($questions);
    }

    /** POST /api/score-questions/{question}/acknowledge: the first time is kept */
    public function acknowledge(ScoreQuestion $question): ScoreQuestionResource
    {
        Gate::authorize('respond', $question);

        return $this->answer($question, []);
    }

    /**
     * POST /api/score-questions/{question}/reply: acknowledges it too. The student
     * may have read a reply already sent, so it is kept (409, with the question).
     */
    public function reply(ReplyToQuestionRequest $request, ScoreQuestion $question): ScoreQuestionResource|JsonResponse
    {
        return $this->answer($question, ['reply' => $request->validated('reply'), 'replied_at' => now()]);
    }

    /**
     * Saves the answer unless the grades of the task's term are finalized by now, or
     * the student isn't in the class any more.
     *
     * @param  array<string, mixed>  $columns
     */
    private function answer(ScoreQuestion $question, array $columns): ScoreQuestionResource|JsonResponse
    {
        $isSaved = GradeStatus::whileOpen($question->enrolment->schoolClass, function () use ($question, $columns) {
            $question->refresh();
            abort_if($question->enrolment->hasEnded(), 403, self::LEFT);
            if ($question->replied_at !== null && $columns !== []) {
                return false;
            }

            return $question->update(['acknowledged_at' => $question->acknowledged_at ?? now(), ...$columns]);
        }, [$question->task->term]);
        $answer = ScoreQuestionResource::make($question->load(ScoreQuestionResource::RELATIONS));

        return $isSaved ? $answer : response()->json(['message' => self::ALREADY_REPLIED, 'current' => $answer->resolve()], 409);
    }
}
