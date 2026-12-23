<?php

namespace App\Http\Controllers;

use App\Models\ScoreQuestionFile;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

/**
 * GET /api/score-question-files/{file} (spec/api.md §5.10): one file of evidence,
 * for the student who asked and the class's professor.
 */
class ScoreQuestionFileController extends Controller
{
    public function show(ScoreQuestionFile $file): JsonResponse
    {
        Gate::authorize('view', $file);

        return response()->json(['data' => ['name' => $file->name, 'dataUrl' => $file->content]]);
    }
}
