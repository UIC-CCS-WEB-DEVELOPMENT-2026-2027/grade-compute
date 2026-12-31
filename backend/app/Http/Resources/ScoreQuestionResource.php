<?php

namespace App\Http\Resources;

use App\Models\ScoreQuestion;
use App\Models\ScoreQuestionFile;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A question about a score (spec/api.md §5.10), as its student and the class's
 * professor read it. Only the professor's has the student's name. The student's
 * own score is in it only when they included it.
 *
 * @mixin ScoreQuestion
 */
class ScoreQuestionResource extends JsonResource
{
    /** What it reads, so a list takes a fixed number of queries. */
    public const RELATIONS = ['task', 'enrolment.schoolClass.termGrades', 'enrolment.student', 'files'];

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'taskId' => $this->task_id,
            'enrolmentId' => $this->enrolment_id,
            'studentName' => $this->when(
                $request->user()->role === 'professor',
                fn () => $this->enrolment->student->name,
            ),
            'details' => $this->details,
            'includedScore' => $this->included_score,
            'status' => $this->status(),
            'reply' => $this->reply,
            'repliedAt' => $this->replied_at?->toJSON(),
            'createdAt' => $this->created_at?->toJSON(),
            'files' => $this->files->map(fn (ScoreQuestionFile $file) => [
                'id' => $file->id,
                'name' => $file->name,
                'type' => $file->type,
                'size' => $file->size,
            ])->values(),
        ];
    }
}
