<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Someone on the default password can only verify their email, choose their own
 * password or sign out. The default is shared, so nothing else may open, including
 * two-factor setup.
 */
class EnsurePasswordChanged
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user?->must_change_password || $request->routeIs('verification.*', 'default-password.*', 'logout')) {
            return $next($request);
        }

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            abort(403);
        }

        return redirect()->route($user->hasVerifiedEmail() ? 'default-password.edit' : 'verification.notice');
    }
}
