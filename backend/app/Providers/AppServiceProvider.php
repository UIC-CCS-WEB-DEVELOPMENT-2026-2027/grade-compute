<?php

namespace App\Providers;

use App\Http\Requests\Auth\LoginRequest;
use App\Support\AuditTrail;
use App\Support\KnownBrowser;
use App\Support\TestInbox;
use GuzzleHttp\Client as HttpClient;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Mail\Events\MessageSending;
use Illuminate\Mail\Transport\ResendTransport;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Resend\Client as ResendClient;
use Resend\Transporters\HttpTransporter;
use Resend\ValueObjects\ApiKey;
use Resend\ValueObjects\Transporter\BaseUri;
use Resend\ValueObjects\Transporter\Headers;
use Symfony\Component\HttpFoundation\Response;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // A relation used without with() fails outside production, so the
        // tests catch N+1 queries (spec/api.md §7).
        Model::preventLazyLoading(! $this->app->isProduction());

        // Resend's own client waits for an answer without end; the app gives up after 20
        // seconds, so this one does sooner.
        Mail::extend('resend', fn () => new ResendTransport(new ResendClient(new HttpTransporter(
            new HttpClient(['connect_timeout' => 5, 'timeout' => 15]),
            BaseUri::from('api.resend.com'),
            Headers::withAuthorization(ApiKey::from((string) config('services.resend.key'))),
        ))));

        // The demo and QA accounts' emails go to one real inbox (T-JM-182).
        Event::listen(MessageSending::class, TestInbox::redirect(...));

        // The rate limits in spec/api.md §3, counted by CountTriesFirst. Too many
        // requests answer 429 with a Retry-After header.
        RateLimiter::for('api', fn (Request $request) => Limit::perMinute(60)
            ->by($request->user()?->id ?: $request->ip()));
        // Sign-in tries are counted per typed email, whether or not an account has it,
        // so a limit never shows that one exists. AuthController signs in only with
        // the email exactly as stored, so another spelling isn't a way around it.
        // An email that isn't text counts as an empty one: LoginRequest refuses it.
        RateLimiter::for('login', function (Request $request) {
            $email = LoginRequest::asStored($request->input('email'));
            $email = is_string($email) ? $email : '';

            // A browser that signed in to this account before has a limit of its own, so
            // nobody else's tries can keep its user out.
            $browser = KnownBrowser::id($request, $email);
            if ($browser !== null) {
                return [
                    Limit::perMinute(5)->by('browser-minute|'.$browser),
                    Limit::perMinutes(15, 20)->by('browser|'.$browser),
                ];
            }

            return [
                // Wrong tries only: a whole class can sign in behind one school address.
                Limit::perMinutes(15, 100)->by('address|'.$request->ip())
                    ->after(fn (Response $response) => $response->getStatusCode() === 422),
                ...$email === '' ? [] : [Limit::perMinutes(15, 20)->by('email|'.$email)
                    ->after(function (Response $response, int $try) use ($email, $request) {
                        if ($try === 20) {
                            AuditTrail::signInBlocked($email, (string) $request->ip());
                        }

                        return true;
                    })],
                Limit::perMinute(5)->by('email-and-address|'.$email.'|'.$request->ip()),
            ];
        });
        RateLimiter::for('register', fn (Request $request) => [
            Limit::perMinute(5)->by('minute|'.$request->ip()),
            // Wrong professor codes only, as many a day as in Settings: otherwise
            // registering would be a way around that limit.
            ...$request->input('role') === 'professor' && filled($request->input('professorCode'))
                ? [Limit::perDay(20)->by('professor-code|'.$request->ip())
                    ->after(fn (Response $response) => self::refusesProfessorCode($response))]
                : [],
        ]);
        // Codes that confirm an email (T-JM-177). Only the ones that were sent count
        // toward an email's limits, so nobody can fill a stranger's inbox.
        RateLimiter::for('registration-code', fn (Request $request) => [
            Limit::perMinute(10)->by('minute|'.$request->ip()),
            Limit::perDay(50)->by('day|'.$request->ip())->after(self::wasSent(...)),
            ...self::emailsPerAddress($request->input('email')),
        ]);
        RateLimiter::for('email-code', fn (Request $request) => self::emailsPerAddress(
            $request->input('email') ?? $request->user()?->email
        ));
        // A forgotten password (T-JM-125). Every request counts, whether or not an account
        // uses the email, so a limit never shows that one exists.
        RateLimiter::for('forgot-password', fn (Request $request) => [
            Limit::perMinute(10)->by('minute|'.$request->ip()),
            Limit::perDay(50)->by('day|'.$request->ip()),
            ...self::emailsPerAddress($request->input('email')),
        ]);
        RateLimiter::for('reset-password', fn (Request $request) => Limit::perMinute(10)->by($request->ip()));
        // A parent's or guardian's link (T-JM-128). Its emails are counted by ParentConsent.
        RateLimiter::for('parent-consent', fn (Request $request) => Limit::perMinute(10)->by($request->ip()));
        // "Stop these emails", from an email (T-JM-196).
        RateLimiter::for('stop-emails', fn (Request $request) => Limit::perMinute(10)->by($request->ip()));
        // Shared by changing the password, deleting the account and correcting its email:
        // each checks it.
        RateLimiter::for('password', fn (Request $request) => Limit::perMinute(5)
            ->by($request->user()?->id ?: $request->ip()));
        RateLimiter::for('professor-code', fn (Request $request) => [
            Limit::perMinute(5)->by('minute|'.$request->user()?->id),
            Limit::perDay(20)->by('day|'.$request->user()?->id),
        ]);
        RateLimiter::for('join', fn (Request $request) => Limit::perMinute(5)
            ->by($request->user()?->id ?: $request->ip()));
        // Counted apart from `join`, the preview, so looking at a class doesn't use up a join.
        RateLimiter::for('join-class', fn (Request $request) => Limit::perMinute(5)
            ->by($request->user()?->id ?: $request->ip()));
        // 500 invitations a day are counted by the controller, per invitation.
        RateLimiter::for('invite', fn (Request $request) => Limit::perMinute(10)
            ->by($request->user()?->id ?: $request->ip()));
        RateLimiter::for('question', fn (Request $request) => Limit::perMinute(10)
            ->by($request->user()?->id ?: $request->ip()));
        RateLimiter::for('parent-link', fn (Request $request) => Limit::perMinute(5)
            ->by($request->user()?->id ?: $request->ip()));
    }

    /**
     * How many codes, or links for a forgotten password, one email can get, whoever
     * asks for them. Each limit that uses it counts its own.
     *
     * @return list<Limit>
     */
    private static function emailsPerAddress(mixed $email): array
    {
        $email = LoginRequest::asStored($email);
        if (! is_string($email) || $email === '') {
            return [];
        }

        return [
            Limit::perMinutes(15, 3)->by('email|'.$email)->after(self::wasSent(...)),
            Limit::perDay(10)->by('email-day|'.$email)->after(self::wasSent(...)),
        ];
    }

    private static function wasSent(Response $response): bool
    {
        return $response->isSuccessful();
    }

    /** Whether an answer to a registration says that its professor code is wrong. */
    private static function refusesProfessorCode(Response $response): bool
    {
        return $response instanceof JsonResponse && isset($response->getData(true)['errors']['professorCode']);
    }
}
