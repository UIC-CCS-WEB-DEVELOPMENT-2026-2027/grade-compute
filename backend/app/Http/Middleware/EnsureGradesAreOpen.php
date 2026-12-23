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
 * A finalized class refuses every change by its professor (spec/api.md §5.10):
 * reading it stays possible. Anyone else goes on to the policy, which answers
 * 404, so a finalized class doesn't show that it exists.
 */
class EnsureGradesAreOpen
{
    public function handle(Request $request, Closure $next): Response
    {
        $class = $request->isMethodSafe() ? null : self::classOf($request);
        if ($class?->isFinalized() && (int) $class->professor_id === (int) $request->user()?->id) {
            abort(403, GradeStatus::CLOSED);
        }

        return $next($request);
    }

    /** The class the route is about, through its task or session if need be. */
    private static function classOf(Request $request): ?SchoolClass
    {
        $record = $request->route('class') ?? $request->route('task') ?? $request->route('session');

        return match (true) {
            $record instanceof SchoolClass => $record,
            $record instanceof Task, $record instanceof ClassSession => $record->schoolClass,
            default => null,
        };
    }
}
