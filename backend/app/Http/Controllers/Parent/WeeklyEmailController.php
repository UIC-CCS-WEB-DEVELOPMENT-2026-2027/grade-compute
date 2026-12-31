<?php

namespace App\Http\Controllers\Parent;

use App\Http\Controllers\Controller;
use App\Http\Requests\ParentLink\StopWeeklyEmailRequest;
use Illuminate\Http\Response;

/**
 * POST /api/parent-emails/stop (spec/api.md §5.7, spec/roles/parent.md §8): turns the
 * weekly email off for the parent it was sent to. Settings turns it on again.
 */
class WeeklyEmailController extends Controller
{
    public function stop(StopWeeklyEmailRequest $request): Response
    {
        $request->parent()->profile()->update(['grade_notifications' => false]);

        return response()->noContent();
    }
}
