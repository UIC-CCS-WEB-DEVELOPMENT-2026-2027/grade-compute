<?php

namespace App\Providers;

use App\Models\User;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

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

        // The rate limits in spec/api.md §3. Too many requests answer 429
        // with a Retry-After header.
        RateLimiter::for('api', fn (Request $request) => Limit::perMinute(60)
            ->by($request->user()?->id ?: $request->ip()));
        // Sign-in tries are counted per account, as the database matches the email,
        // or per typed email when no account has it. An email that isn't text counts
        // as an empty one: LoginRequest refuses it.
        RateLimiter::for('login', function (Request $request) {
            $email = $request->input('email');
            $email = is_string($email) ? Str::lower(trim($email)) : '';
            $id = $email === '' ? null : User::where('email', $email)->value('id');
            $account = $id === null ? 'email:'.$email : 'user:'.$id;

            $perAddress = Limit::perMinute(5)->by($account.'|'.$request->ip());

            // The longer limit comes first: when both are used up, Laravel answers
            // with the first one's wait, which the app shows.
            return $email === ''
                ? $perAddress
                : [Limit::perMinutes(15, 20)->by('any-address|'.$account), $perAddress];
        });
        RateLimiter::for('register', fn (Request $request) => Limit::perMinute(5)
            ->by($request->ip()));
        RateLimiter::for('password', fn (Request $request) => Limit::perMinute(5)
            ->by($request->user()?->id ?: $request->ip()));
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
}
