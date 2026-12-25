<?php

namespace App\Policies;

use App\Models\ScoreChange;
use App\Models\User;
use App\Policies\Concerns\ChecksAccess;
use Illuminate\Auth\Access\Response;

/**
 * A change to an official score: the enrolment's student and the class's
 * professor read it (SPEC.md §6, "Changes to official scores").
 */
class ScoreChangePolicy
{
    use ChecksAccess;

    public function view(User $user, ScoreChange $change): Response
    {
        $enrolment = $change->score->enrolment;
        // Null when the student isn't in the class any more: only the class's former
        // students (GET /api/classes/{class}/former-students) show its history then.
        $visible = $enrolment !== null && (($user->role === 'student' && $this->is($user, $enrolment->student_id))
            || $this->teaches($user, $enrolment->schoolClass));

        return $visible ? Response::allow() : $this->hidden();
    }
}
