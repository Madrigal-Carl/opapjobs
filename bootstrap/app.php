<?php

use App\Actions\Health\SendAlertAction;
use App\Exceptions\Account\AccountException;
use App\Exceptions\JobPost\AgencyUnavailableException;
use App\Exceptions\JobPost\JobPostException;
use App\Http\Middleware\AddSecurityHeaders;
use App\Http\Middleware\CheckUserSuspended;
use App\Http\Middleware\EnsureAgencyCanMakeChanges;
use App\Http\Middleware\EnsureCanAccessDashboard;
use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\RedirectStaffToDashboard;
use App\Http\Middleware\RequireStaffTwoFactor;
use App\Support\RoleHome;
use App\Support\Toast;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Spatie\Permission\Middleware\PermissionMiddleware;
use Spatie\Permission\Middleware\RoleMiddleware;
use Spatie\Permission\Middleware\RoleOrPermissionMiddleware;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        channels: __DIR__.'/../routes/channels.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->encryptCookies(except: ['appearance', 'sidebar_state']);

        $middleware->append(AddSecurityHeaders::class);

        // Changing a password signs the account out everywhere else.
        $middleware->authenticateSessions();

        $middleware->web(append: [
            HandleAppearance::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
            CheckUserSuspended::class,
        ]);

        $middleware->alias([
            'agency.changes' => EnsureAgencyCanMakeChanges::class,
            'dashboard.access' => EnsureCanAccessDashboard::class,
            'redirect.staff' => RedirectStaffToDashboard::class,
            'staff.two-factor' => RequireStaffTwoFactor::class,
            'role' => RoleMiddleware::class,
            'permission' => PermissionMiddleware::class,
            'role_or_permission' => RoleOrPermissionMiddleware::class,
        ]);

        $middleware->redirectUsersTo(
            fn (Request $request) => RoleHome::pathFor($request->user()),
        );
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Null keeps the normal logging.
        $exceptions->report(fn (Throwable $exception) => app(SendAlertAction::class)->error($exception, request()->route() === null
            ? 'A background task or an unknown address'
            : request()->method().' /'.ltrim(request()->route()->uri(), '/')));

        $isJobForm = fn (Request $request): bool => $request->routeIs(
            'dashboard.jobs.create', 'dashboard.jobs.store', 'dashboard.jobs.edit', 'dashboard.jobs.update',
            'dashboard.jobs.status', 'dashboard.jobs.archive', 'dashboard.jobs.duplicates', 'dashboard.employers*',
            'dashboard.system.job-posts.store', 'dashboard.system.job-posts.update', 'dashboard.system.job-posts.status',
        );

        $exceptions->render(function (AccountException $exception, Request $request) {
            if (! $request->routeIs('dashboard.accounts*')) {
                return null;
            }

            Toast::error($exception->status === 422 && $exception->field ? __('Please fix the highlighted fields.') : $exception->getMessage());

            if ($exception->status === 403) {
                if ($request->expectsJson()) {
                    return response()->json(['message' => $exception->getMessage()], 403);
                }

                return back()->withErrors(['error' => $exception->getMessage()])->setStatusCode(403);
            }

            if ($request->expectsJson()) {
                return response()->json([
                    'message' => $exception->getMessage(),
                    'errors' => $exception->field ? [$exception->field => [$exception->getMessage()]] : [],
                ], $exception->status);
            }

            return back()
                ->withErrors($exception->field ? [$exception->field => $exception->getMessage()] : [])
                ->withInput();
        });

        $exceptions->render(function (JobPostException $exception, Request $request) use ($isJobForm) {
            if (! $isJobForm($request)) {
                if (! $exception instanceof AgencyUnavailableException || $request->expectsJson()) {
                    return null;
                }
                // Opening a pending application sends this one by itself, so it stays silent.
                if (! $request->routeIs('dashboard.applications.review')) {
                    Toast::error($exception->getMessage());
                }

                return back()->withErrors(['error' => $exception->getMessage()]);
            }
            Toast::error($exception->getMessage());
            if ($exception->status === 403) {
                if ($request->isMethod('GET') && ! $request->expectsJson()) {
                    return Inertia::render('dashboard/jobs/unavailable', ['message' => $exception->getMessage()])
                        ->toResponse($request)->setStatusCode(403);
                }

                return response()->json(['message' => $exception->getMessage(), 'toast' => [
                    'type' => 'error', 'message' => $exception->getMessage(),
                ]], 403);
            }
            if ($request->expectsJson()) {
                return response()->json(['message' => $exception->getMessage(), 'toast' => [
                    'type' => 'error', 'message' => $exception->getMessage(),
                ]], $exception->status);
            }

            return back()->withErrors([$exception->field ?? 'job_post' => $exception->getMessage()])->withInput();
        });

        $exceptions->render(function (Throwable $exception, Request $request) use ($isJobForm) {
            if ($request->routeIs('dashboard.accounts*') && ! ($exception instanceof ValidationException
                || $exception instanceof AuthenticationException || $exception instanceof AccountException)) {
                if ($exception instanceof HttpExceptionInterface || $exception instanceof AuthorizationException) {
                    $status = $exception instanceof AuthorizationException ? 403 : $exception->getStatusCode();
                    if ($status === 403) {
                        Toast::error(__('Something went wrong. The staff account was not saved.'));

                        if ($request->expectsJson()) {
                            return response()->json(['message' => __('Something went wrong. The staff account was not saved.')], 403);
                        }

                        return back()->with('toast', ['type' => 'error', 'title' => __('Error'), 'message' => __('Something went wrong. The staff account was not saved.')])->setStatusCode(403);
                    }

                    return null;
                }
                $message = $request->routeIs('dashboard.accounts.archive')
                    ? __('Something went wrong. The staff account was not archived. Please try again.')
                    : __('Something went wrong. The staff account was not saved.');
                Toast::error($message);
                if ($request->expectsJson()) {
                    return response()->json(['message' => $message], 500);
                }
                if ($request->routeIs('dashboard.accounts.archive')) {
                    return back()->withErrors(['account' => $message]);
                }

                return back()->with('toast', ['type' => 'error', 'title' => __('Error'), 'message' => $message]);
            }

            if (! $isJobForm($request) || $exception instanceof ValidationException
                || $exception instanceof AuthenticationException || $exception instanceof JobPostException) {
                return null;
            }
            if ($exception instanceof HttpExceptionInterface || $exception instanceof AuthorizationException) {
                $status = $exception instanceof AuthorizationException ? 403 : $exception->getStatusCode();
                if ($status !== 403) {
                    return null;
                }
                $message = __('You do not have permission to manage job posts.');
            } else {
                $status = 500;
                $message = $request->routeIs('dashboard.employers*')
                    ? ($request->routeIs('dashboard.employers.store')
                        ? __('Something went wrong. The employer was not added. Please try again.')
                        : __('Something went wrong. The employer was not changed. Please try again.'))
                    : ($request->routeIs('dashboard.jobs.store', 'dashboard.jobs.create', 'dashboard.jobs.duplicates')
                        ? __('Something went wrong. Your job post was not published. Please try again.')
                        : __('Something went wrong. Your job post was not changed. Please try again.'));
            }
            Toast::error($message);
            if ($status === 403 && $request->isMethod('GET') && ! $request->expectsJson()) {
                return Inertia::render('dashboard/jobs/unavailable', ['message' => $message])
                    ->toResponse($request)->setStatusCode(403);
            }
            if ($status === 403 || $request->expectsJson()) {
                return response()->json(['message' => $message, 'toast' => ['type' => 'error', 'message' => $message]], $status);
            }

            return back()->withErrors(['job_post' => $message])->withInput();
        });

        // The error pages are plain HTML, which Inertia would show inside a pop-up over the old page.
        $exceptions->respond(function (SymfonyResponse $response, Throwable $exception, Request $request): SymfonyResponse {
            $status = $response->getStatusCode();

            // A background part of a page keeps its own error: a full reload would ask for it again, forever.
            if (! $request->header('X-Inertia') || $request->header('X-Inertia-Partial-Component') || $response->headers->has('X-Inertia') || $response instanceof JsonResponse
                || $status < 400 || ($status >= 500 && config('app.debug'))) {
                return $response;
            }

            // Reloading the address in full shows the matching error page.
            if ($request->isMethod('GET')) {
                return Inertia::location($request->fullUrl());
            }

            $message = match ($status) {
                403 => __('Your account can’t do that.'),
                404 => __('That record no longer exists. Refresh the page.'),
                413 => __('That file is too large.'),
                419 => __('This page has expired. Please try again.'),
                429 => __('Too many tries. Please wait a minute.'),
                default => __('Something went wrong. Please try again.'),
            };
            Toast::error($message);

            // Without an error, Inertia would run the form's success step.
            return back(303)->withErrors(['error' => $message]);
        });

        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
