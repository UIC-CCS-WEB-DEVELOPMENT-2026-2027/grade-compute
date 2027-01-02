<?php

namespace App\Http\Middleware;

use App\Models\ClassSession;
use App\Models\SchoolClass;
use App\Models\Task;
use App\Support\GradeStatus;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * A finalized class refuses every change by its professor (spec/api.md §5.10),
 * and a finalized term every change to its tasks and sessions: reading them stays
 * possible. Anyone else goes on to the policy, which answers 404, so a finalized
 * class doesn't show that it exists.
 */
class EnsureGradesAreOpen
{
    public function handle(Request $request, Closure $next): Response
    {
        $record = $request->isMethodSafe() ? null
            : $request->route('class') ?? $request->route('task') ?? $request->route('session');
        $class = self::classOf($record);
        if ($class !== null && (int) $class->professor_id === (int) $request->user()?->id) {
            // A student's own task is left to the controller, which answers 404.
            $ofTerm = $record instanceof ClassSession || ($record instanceof Task && $record->enrolment_id === null);
            GradeStatus::refuseFinalized($class, $ofTerm ? [$record->term] : []);
        }

        return $next($request);
    }

    /** The class the route's record is in. */
    private static function classOf(mixed $record): ?SchoolClass
    {
        return match (true) {
            $record instanceof SchoolClass => $record,
            $record instanceof Task, $record instanceof ClassSession => $record->schoolClass,
            default => null,
        };
    }
}
