<?php

namespace App\Http\Controllers\Professor;

use App\Http\Controllers\Controller;
use App\Http\Requests\Professor\ReplyToQuestionRequest;
use App\Http\Resources\ScoreQuestionResource;
use App\Models\SchoolClass;
use App\Models\ScoreQuestion;
use App\Support\GradeStatus;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * The questions a class's students sent about their scores, and the professor's
 * answers (spec/api.md §5.10, spec/roles/professor.md §16).
 */
class ClassQuestionController extends Controller
{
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

    /** POST /api/score-questions/{question}/reply: acknowledges it too */
    public function reply(ReplyToQuestionRequest $request, ScoreQuestion $question): ScoreQuestionResource
    {
        return $this->answer($question, ['reply' => $request->validated('reply'), 'replied_at' => now()]);
    }

    /**
     * Saves the answer unless the class's grades are finalized by now.
     *
     * @param  array<string, mixed>  $columns
     */
    private function answer(ScoreQuestion $question, array $columns): ScoreQuestionResource
    {
        DB::transaction(function () use ($question, $columns) {
            GradeStatus::ensureOpen($question->enrolment->schoolClass);
            $question->refresh();
            $question->update(['acknowledged_at' => $question->acknowledged_at ?? now(), ...$columns]);
        });

        return ScoreQuestionResource::make($question->load(ScoreQuestionResource::RELATIONS));
    }
}
