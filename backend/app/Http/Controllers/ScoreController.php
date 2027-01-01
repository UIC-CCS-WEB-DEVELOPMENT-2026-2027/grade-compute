<?php

namespace App\Http\Controllers;

use App\Http\Requests\Enrolment\UpdateScoreRequest;
use App\Http\Resources\EnrolmentResource;
use App\Models\Enrolment;
use App\Models\Score;
use App\Models\Task;
use App\Support\ScoreText;
use App\Support\StudentEdits;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;

/**
 * PUT /api/enrolments/{enrolment}/scores/{task} (spec/api.md §5.4): the student's
 * own score for a task. An official score can't be changed here.
 */
class ScoreController extends Controller
{
    public const HAS_OFFICIAL = 'This task has an official score.';

    /**
     * Saves the score, keeping when the task was first scored, as withStudentScore
     * does in the browser (frontend/src/lib/grades.js); clearing it clears the time.
     */
    public function update(UpdateScoreRequest $request, Enrolment $enrolment, Task $task): JsonResponse
    {
        return StudentEdits::whileOpen($enrolment, function () use ($request, $enrolment, $task) {
            // The professor may have deleted the task or changed its maximum just now.
            $task = Task::whereKey($task->id)->firstOrFail();
            $score = Score::firstOrNew(['task_id' => $task->id, 'enrolment_id' => $enrolment->id]);
            if ($score->official_score !== null) {
                throw ValidationException::withMessages(['studentReportedScore' => self::HAS_OFFICIAL]);
            }
            $text = (string) $request->validated('studentReportedScore');
            if (! ScoreText::isValid($text, (int) $task->max_score)) {
                throw ValidationException::withMessages(['studentReportedScore' => ScoreText::message((int) $task->max_score)]);
            }

            $cleared = $text === '';
            $score->fill([
                'student_reported_score' => $cleared ? null : (int) $text,
                'student_scored_at' => $cleared ? null : ($score->student_scored_at ?? now()),
            ])->save();

            return response()->json(['data' => EnrolmentResource::task($task, $score)]);
        }, $task->term);
    }
}
