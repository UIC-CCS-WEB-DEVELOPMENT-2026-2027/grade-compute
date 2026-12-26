<?php

namespace App\Policies;

use App\Models\ScoreQuestion;
use App\Models\User;
use App\Policies\Concerns\ChecksAccess;
use Illuminate\Auth\Access\Response;

/**
 * A question about a score (spec/features.md F28): the student who asked and the
 * class's professor read it, and only that professor answers it. Nobody else may
 * know that it exists, linked parents included. A student who left the class doesn't
 * see it any more.
 */
class ScoreQuestionPolicy
{
    use ChecksAccess;

    public function view(User $user, ScoreQuestion $question): Response
    {
        return $this->allowIf($this->visible($user, $question), false);
    }

    /** Acknowledge it or reply to it. */
    public function respond(User $user, ScoreQuestion $question): Response
    {
        return $this->allowIf(
            $this->teaches($user, $question->enrolment->schoolClass),
            $this->visible($user, $question),
        );
    }

    private function visible(User $user, ScoreQuestion $question): bool
    {
        $enrolment = $question->enrolment;

        return ($user->role === 'student' && ! $enrolment->hasEnded() && $this->is($user, $enrolment->student_id))
            || $this->teaches($user, $enrolment->schoolClass);
    }
}
