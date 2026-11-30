<?php

namespace App\Policies;

use App\Models\Task;
use App\Models\User;
use App\Policies\Concerns\ChecksAccess;
use Illuminate\Auth\Access\Response;

/**
 * Tasks (SPEC.md §6).
 * - A class's task: its students and linked parents read it; its professor reads
 *   and writes it. Administrators don't see tasks.
 * - A custom task (with an enrolment): only that enrolment's student.
 */
class TaskPolicy
{
    use ChecksAccess;

    public function view(User $user, Task $task): Response
    {
        if ($task->enrolment_id !== null) {
            return $this->ownsCustomTask($user, $task) ? Response::allow() : $this->hidden();
        }
        $class = $task->schoolClass;
        $visible = $this->teaches($user, $class)
            || $this->isEnrolledIn($user, $class)
            || $this->isLinkedParentInClass($user, $class);

        return $visible ? Response::allow() : $this->hidden();
    }

    public function update(User $user, Task $task): Response
    {
        $allowed = $task->enrolment_id !== null
            ? $this->ownsCustomTask($user, $task)
            : $this->teaches($user, $task->schoolClass);

        return $this->allowIf($allowed, $this->view($user, $task)->allowed());
    }

    public function delete(User $user, Task $task): Response
    {
        return $this->update($user, $task);
    }

    private function ownsCustomTask(User $user, Task $task): bool
    {
        return $user->role === 'student' && $this->is($user, $task->enrolment->student_id);
    }
}
