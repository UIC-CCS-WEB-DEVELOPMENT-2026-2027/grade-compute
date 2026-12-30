<?php

use App\Http\Middleware\CountTriesFirst;
use App\Http\Middleware\EnsureAccountIsUsable;
use App\Http\Middleware\EnsureEmailIsConfirmed;
use App\Http\Middleware\EnsureGradesAreOpen;
use App\Http\Middleware\EnsureSameAccount;
use App\Http\Middleware\EnsureUserHasRole;
use App\Http\Middleware\LimitRequestSize;
use App\Http\Middleware\OnlyThroughVercel;
use App\Http\Middleware\RefuseMalformedInput;
use App\Support\KnownBrowser;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\ValidatePostSize;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Sanctum's SPA cookie sign-in: requests from the React app's site
        // (SANCTUM_STATEFUL_DOMAINS) use the session cookie (spec/api.md §1).
        $middleware->statefulApi();
        // Hosted, requests reach the API through Vercel's rewrite and Render's
        // proxy, which say in X-Forwarded-* headers that the visitor used HTTPS
        // (T-JM-8). Render's address is public, so OnlyThroughVercel first turns
        // away what didn't come through Vercel, and keeps the visitor's address.
        $middleware->prepend(OnlyThroughVercel::class);
        $middleware->trustProxies(at: '*');
        // The size of a request, before anything reads its body, and then text and
        // record numbers that can't be read (spec/api.md §1, §4).
        $middleware->replace(ValidatePostSize::class, LimitRequestSize::class);
        $middleware->api(append: [RefuseMalformedInput::class]);
        // A password keeps the spaces around it. Laravel already leaves `password`
        // as typed; these are the API's names for the other two password fields.
        $middleware->trimStrings(except: ['passwordConfirmation', 'currentPassword']);
        // KnownBrowser encrypts and checks its cookie itself.
        $middleware->encryptCookies(except: [KnownBrowser::COOKIE]);
        // 60 requests a minute per user on every /api route (spec/api.md §3);
        // the limiters are in AppServiceProvider.
        $middleware->throttleApi();
        // spec/api.md §2's account status, confirmed email and role checks, and §5.10's check of a
        // finalized class, named for the routes.
        $middleware->alias([
            'account' => EnsureAccountIsUsable::class,
            'confirmed' => EnsureEmailIsConfirmed::class,
            'grades.open' => EnsureGradesAreOpen::class,
            'role' => EnsureUserHasRole::class,
            // Laravel's own rate limiting, counting each try before it is let through.
            'throttle' => CountTriesFirst::class,
        ]);
        // They come before the record is looked up, so an account the route isn't
        // for gets the same answer whether or not the record exists.
        $middleware->prependToPriorityList(before: SubstituteBindings::class, prepend: EnsureSameAccount::class);
        $middleware->prependToPriorityList(before: SubstituteBindings::class, prepend: EnsureAccountIsUsable::class);
        $middleware->prependToPriorityList(before: SubstituteBindings::class, prepend: EnsureUserHasRole::class);
        $middleware->prependToPriorityList(before: SubstituteBindings::class, prepend: EnsureEmailIsConfirmed::class);
        // The API has no sign-in page to send guests to: they get a 401.
        $middleware->redirectGuestsTo(fn (Request $request) => $request->is('api/*') ? null : '/');
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Every /api error is JSON in Laravel's format, `message` and, for a
        // 422, `errors`, whatever the Accept header says (spec/api.md §4).
        // With APP_DEBUG=false a 500 says only "Server Error".
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson()
        );
        // A record that isn't there answers as one the caller can't see does
        // (spec/api.md §2), and so does an unknown address: Laravel's own words
        // for them name the model or the route. A message written for the user stays.
        $exceptions->render(function (NotFoundHttpException $e, Request $request) {
            $unnamed = $e->getMessage() === '' || $e->getPrevious() instanceof ModelNotFoundException || $request->route() === null;
            if ($request->is('api/*') && $unnamed) {
                // Written out exactly as Laravel's handler writes the others.
                return response()->json(['message' => 'Not Found'], 404, $e->getHeaders(), JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
            }
        });
    })->create();
