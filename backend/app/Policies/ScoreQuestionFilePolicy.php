<?php

namespace App\Policies;

use App\Models\ScoreQuestionFile;
use App\Models\User;
use Illuminate\Auth\Access\Response;

/**
 * A question's evidence: whoever may read the question (ScoreQuestionPolicy).
 */
class ScoreQuestionFilePolicy
{
    public function view(User $user, ScoreQuestionFile $file): Response
    {
        return (new ScoreQuestionPolicy)->view($user, $file->question);
    }
}
