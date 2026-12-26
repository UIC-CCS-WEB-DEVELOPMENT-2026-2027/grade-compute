<?php

namespace App\Providers;

use App\Http\Requests\Auth\LoginRequest;
use App\Support\AuditTrail;
use App\Support\KnownBrowser;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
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
        // Shared by changing the password and deleting the account: both check it.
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

    /** Whether an answer to a registration says that its professor code is wrong. */
    private static function refusesProfessorCode(Response $response): bool
    {
        return $response instanceof JsonResponse && isset($response->getData(true)['errors']['professorCode']);
    }
}
