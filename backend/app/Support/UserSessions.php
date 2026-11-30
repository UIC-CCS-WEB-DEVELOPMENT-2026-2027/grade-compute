<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

/**
 * A user's sign-in sessions, from Laravel's `sessions` table (SESSION_DRIVER=database).
 *
 * The browser never sees a session's real id: that id is what the session cookie
 * carries, so it would be enough to take the session over. The API names each
 * session by a SHA-256 hash of its id instead (owner decision, 2026-11-30).
 */
class UserSessions
{
    /** The id the API shows for a session. */
    public static function publicId(string $sessionId): string
    {
        return hash('sha256', $sessionId);
    }

    /**
     * The user's sessions, most recently active first.
     *
     * @return Collection<int, object{id: string, user_agent: ?string, last_activity: int}>
     */
    public static function of(User $user): Collection
    {
        return DB::table('sessions')
            ->where('user_id', $user->id)
            ->orderByDesc('last_activity')
            ->get(['id', 'user_agent', 'last_activity']);
    }

    /** The real id of the user's session with this public id, or null. */
    public static function find(User $user, string $publicId): ?string
    {
        return self::of($user)->first(fn (object $session) => hash_equals(self::publicId($session->id), $publicId))?->id;
    }

    /**
     * Signs out the session making the request: the user, then the session and
     * its CSRF token. Only a request from the React app's site has a session.
     */
    public static function signOutCurrent(Request $request): void
    {
        Auth::guard('web')->logout();
        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }
    }

    /** Signs out one session. */
    public static function signOut(string $sessionId): void
    {
        DB::table('sessions')->where('id', $sessionId)->delete();
    }

    /** Signs out every session of the user except the one making the request. */
    public static function signOutOthers(User $user, ?string $currentSessionId): void
    {
        DB::table('sessions')
            ->where('user_id', $user->id)
            ->when($currentSessionId, fn ($query) => $query->where('id', '!=', $currentSessionId))
            ->delete();
    }
}
