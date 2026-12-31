<?php

namespace App\Support;

use App\Mail\WeeklyScoresMail;
use App\Models\Enrolment;
use App\Models\ParentLink;
use App\Models\Profile;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Mail;
use Resend\Exceptions\ErrorException;
use Symfony\Component\Mailer\Exception\TransportExceptionInterface;
use Throwable;

/**
 * The weekly email about new scores (spec/roles/parent.md §8, T-JM-196). It needs three
 * yeses: the student's on the link (`weekly_email_agreed_at`), the parent's switch
 * (`grade_notifications`) and a site that can send emails. `app:email-parents` sends it.
 */
class WeeklyEmail
{
    /** How long a parent waits for the next one. */
    public const EVERY_DAYS = 7;

    /** How long a score is news, as on the parent's screen (frontend/src/features/parent/lib/portal.js). */
    public const NEWS_DAYS = 14;

    /** How many go out in 24 hours: the site's codes and password links share its email plan. */
    public const DAILY = 50;

    /** The email service is down, or its plan is used up: the rest wait for the next run. */
    private const FAILURES_IN_A_ROW = 3;

    /** Sends the emails that are due, as many as the day still has room for. Returns how many went out. */
    public static function send(): int
    {
        $sent = 0;
        $failed = [];
        $failuresInARow = 0;
        while (EmailConfirmation::isOffered() && $failuresInARow < self::FAILURES_IN_A_ROW && self::hasRoomToday()) {
            // Read again for each one, so what changed meanwhile counts.
            $profile = self::due()->whereNotIn('user_id', $failed)->first();
            if ($profile === null) {
                break;
            }
            $last = $profile->getRawOriginal('grades_emailed_at');
            $now = now();
            // Marked before it is sent, and only by one run, so nobody gets it twice.
            if (! self::mark($profile, $last, $now)) {
                $failed[] = $profile->user_id;

                continue;
            }
            try {
                Mail::to($profile->user->email)->send(new WeeklyScoresMail($profile->user));
                $sent++;
                $failuresInARow = 0;
            } catch (Throwable $e) {
                report($e);
                if (self::surelyNotSent($e)) {
                    self::mark($profile, $now, $last);
                }
                $failed[] = $profile->user_id;
                $failuresInARow++;
            }
        }

        return $sent;
    }

    /**
     * The profiles of the parents who are due, those waiting longest first.
     *
     * @return Builder<Profile>
     */
    public static function due(): Builder
    {
        return Profile::query()
            ->where('grade_notifications', true)
            ->where(fn (Builder $profile) => $profile->whereNull('grades_emailed_at')
                ->orWhere('grades_emailed_at', '<=', now()->subDays(self::EVERY_DAYS)))
            ->whereHas('user', fn (Builder $parent) => $parent
                ->where('role', 'parent')
                ->where('status', 'active')
                ->whereNotNull('email_verified_at')
                ->tap(PrivacyConsent::whereGiven(...)))
            ->whereIn('user_id', self::linksWithNews()->select('parent_links.parent_id'))
            ->orderBy('grades_emailed_at')
            ->orderBy('user_id');
    }

    /**
     * Approved links whose student agreed to the email, with an official score first
     * entered since then and since the parent's last one. The scores are those of the
     * subjects the parent's screen opens on.
     *
     * @return Builder<ParentLink>
     */
    private static function linksWithNews(): Builder
    {
        return ParentLink::query()
            ->join('profiles', 'profiles.user_id', '=', 'parent_links.parent_id')
            ->join('enrolments', 'enrolments.student_id', '=', 'parent_links.student_id')
            ->join('scores', 'scores.enrolment_id', '=', 'enrolments.id')
            ->where('parent_links.status', 'approved')
            ->whereNotNull('parent_links.weekly_email_agreed_at')
            ->whereHas('student', fn (Builder $student) => $student
                ->where('status', 'active')
                ->tap(PrivacyConsent::whereGiven(...)))
            ->whereIn('enrolments.id', Enrolment::query()->officialIn(Semesters::current())->select('id'))
            ->whereNotNull('scores.official_score')
            ->where('scores.official_scored_at', '>', now()->subDays(self::NEWS_DAYS))
            ->whereColumn('scores.official_scored_at', '>', 'parent_links.weekly_email_agreed_at')
            ->where(fn (Builder $score) => $score->whereNull('profiles.grades_emailed_at')
                ->orWhereColumn('scores.official_scored_at', '>', 'profiles.grades_emailed_at'));
    }

    /**
     * Resend said no, or was never asked. Without an answer that can be read (it was
     * late, say) the email may be on its way, and the parent mustn't get it again.
     */
    private static function surelyNotSent(Throwable $e): bool
    {
        return ! $e instanceof TransportExceptionInterface || $e->getPrevious() instanceof ErrorException;
    }

    private static function hasRoomToday(): bool
    {
        return Profile::where('grades_emailed_at', '>', now()->subDay())->count() < self::DAILY;
    }

    /** Changes when a parent last got the email; false if another run changed it first. */
    private static function mark(Profile $profile, mixed $from, mixed $to): bool
    {
        return Profile::whereKey($profile->id)->where('grades_emailed_at', $from)
            ->toBase()->update(['grades_emailed_at' => $to]) === 1;
    }

    public static function scoresUrl(): string
    {
        return self::site().'/parent';
    }

    /**
     * Where "Stop these emails" goes. Its key follows a #, so no server or log sees it,
     * and it works for as long as the account exists.
     */
    public static function stopUrl(User $parent): string
    {
        return self::site().'/stop-emails#'.http_build_query(['token' => $parent->id.'-'.self::signatureOf($parent->id)]);
    }

    /** The parent a stop link's key belongs to, if it is right. */
    public static function parentOf(string $token): ?User
    {
        [$id, $signature] = [...explode('-', $token, 2), ''];
        if (! ctype_digit($id) || ! hash_equals(self::signatureOf((int) $id), $signature)) {
            return null;
        }

        return User::where('role', 'parent')->find((int) $id);
    }

    /** Only the site can make it: it is signed with the app's key. */
    private static function signatureOf(int $parentId): string
    {
        return hash_hmac('sha256', "weekly-email|stop|$parentId", (string) config('app.key'));
    }

    private static function site(): string
    {
        return rtrim((string) config('app.url'), '/');
    }
}
