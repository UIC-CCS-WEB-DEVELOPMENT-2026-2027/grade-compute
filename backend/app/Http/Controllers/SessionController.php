<?php

namespace App\Http\Controllers;

use App\Http\Resources\SessionResource;
use App\Support\UserSessions;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

/**
 * The signed-in user's sessions in Settings (spec/api.md §5.2). Only the user's
 * own sessions are ever read or signed out.
 */
class SessionController extends Controller
{
    /**
     * GET /api/sessions.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        return SessionResource::collection(UserSessions::of($request->user()));
    }

    /**
     * DELETE /api/sessions/{id}: signs out that session. The one making the
     * request is signed out the way POST /api/logout does it.
     */
    public function destroy(Request $request, string $id): Response
    {
        $sessionId = UserSessions::find($request->user(), $id);
        abort_if($sessionId === null, 404, 'This session doesn\'t exist any more.');

        if ($request->hasSession() && $sessionId === $request->session()->getId()) {
            UserSessions::signOutCurrent($request);
        } else {
            UserSessions::signOut($sessionId);
        }

        return response()->noContent();
    }

    /**
     * DELETE /api/sessions: signs out every other session.
     */
    public function destroyOthers(Request $request): Response
    {
        UserSessions::signOutOthers(
            $request->user(),
            $request->hasSession() ? $request->session()->getId() : null,
        );

        return response()->noContent();
    }
}
