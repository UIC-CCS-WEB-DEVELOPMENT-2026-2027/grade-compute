<?php

namespace App\Http\Controllers\Professor;

use App\Http\Controllers\Controller;
use App\Http\Requests\Professor\InviteStudentsRequest;
use App\Models\ClassInvitation;
use App\Models\SchoolClass;
use App\Models\User;
use App\Support\GradeStatus;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;

/**
 * A class's invitations (spec/api.md §5.6, spec/roles/professor.md §3, T-JM-161), by
 * its professor only. Every email gets the same answer, so a professor can't find
 * out who has an account, or who declined.
 */
class InvitationController extends Controller
{
    /** The most invitations a professor can send in a day. */
    public const A_DAY = 500;

    /** GET /api/classes/{class}/invitations: those not accepted yet, newest first. */
    public function index(SchoolClass $class): JsonResponse
    {
        Gate::authorize('update', $class);

        return response()->json(['data' => $class->invitations()->latest('id')->get()->map(self::invitation(...))]);
    }

    /** POST /api/classes/{class}/invitations */
    public function store(InviteStudentsRequest $request, SchoolClass $class): JsonResponse
    {
        $professor = $request->user();
        [$valid, $invalid] = $request->emails();

        return DB::transaction(function () use ($professor, $class, $valid, $invalid) {
            // Held, so two requests at once can't both use what is left of the day's limit.
            $professor->hold();

            return GradeStatus::whileOpen($class, function () use ($professor, $class, $valid, $invalid) {
                $inClass = User::whereIn('email', $valid)
                    ->whereHas('enrolments', fn ($enrolments) => $enrolments->where('school_class_id', $class->id))
                    ->pluck('email')->all();
                $invited = $class->invitations()->whereIn('email', $valid)->pluck('email')->all();
                $new = array_values(array_diff($valid, $inClass, $invited));
                self::useDailyLimit($professor, count($new));

                $class->invitations()->insertOrIgnore(array_map(fn (string $email) => [
                    'school_class_id' => $class->id,
                    'email' => $email,
                    'created_at' => now(),
                    'updated_at' => now(),
                ], $new));
                // The database may treat two spellings as one email (é and e), and then kept
                // the invitation it had.
                $sent = $class->invitations()->whereIn('email', $new)->latest('id')->get()
                    ->filter(fn (ClassInvitation $invitation) => in_array($invitation->email, $new, true));
                $notSent = array_diff($new, $sent->pluck('email')->all());
                $skipped = fn (array $emails, string $reason) => array_map(
                    fn (string $email) => ['email' => $email, 'reason' => $reason],
                    array_values($emails),
                );

                return response()->json(['data' => [
                    'sent' => $sent->map(self::invitation(...))->values(),
                    'skipped' => [
                        ...$skipped(array_intersect($valid, $inClass), 'in_class'),
                        ...$skipped([...array_diff(array_intersect($valid, $invited), $inClass), ...$notSent], 'invited'),
                        ...$skipped($invalid, 'invalid'),
                    ],
                ]], 201);
            });
        });
    }

    /** DELETE /api/classes/{class}/invitations: every one of them. */
    public function destroyAll(SchoolClass $class): Response
    {
        Gate::authorize('update', $class);
        GradeStatus::whileOpen($class, fn () => $class->invitations()->delete());

        return response()->noContent();
    }

    /** DELETE /api/classes/{class}/invitations/{invitation} */
    public function destroy(SchoolClass $class, int $invitation): Response
    {
        Gate::authorize('update', $class);
        GradeStatus::whileOpen($class, fn () => $class->invitations()->findOrFail($invitation)->delete());

        return response()->noContent();
    }

    /** Refuses more invitations than the professor has left today (429), or counts them. */
    private static function useDailyLimit(User $professor, int $count): void
    {
        if ($count === 0) {
            return;
        }
        // Counted before it is checked, so two lists sent at once can't both fit.
        $key = "invitations:$professor->id";
        $sent = RateLimiter::increment($key, 24 * 60 * 60, $count);
        if ($sent > self::A_DAY) {
            RateLimiter::decrement($key, 24 * 60 * 60, $count);
            $left = max(0, self::A_DAY - ($sent - $count));
            $invitations = $left === 1 ? '1 more invitation' : "$left more invitations";
            abort(429, "You can send $invitations today.", ['Retry-After' => (string) RateLimiter::availableIn($key)]);
        }
    }

    /**
     * @return array{id: int, email: string, sentAt: string|null}
     */
    private static function invitation(ClassInvitation $invitation): array
    {
        return [
            'id' => $invitation->id,
            'email' => $invitation->email,
            'sentAt' => $invitation->created_at?->toJSON(),
        ];
    }
}
