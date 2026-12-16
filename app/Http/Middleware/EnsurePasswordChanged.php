<?php

namespace App\Http\Middleware;

use App\Services\Account\SignInVerificationService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Someone on the default password can only verify their email, then choose their own
 * password, or sign out. Nothing else opens, including two-factor setup.
 */
class EnsurePasswordChanged
{
    public function __construct(private SignInVerificationService $verification) {}

    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user?->must_change_password || $request->routeIs('logout', 'default-password.confirm', 'default-password.approve')) {
            return $next($request);
        }

        $verified = $this->verification->isVerified($user, $request->session());
        $allowed = $verified ? ['default-password.edit', 'default-password.update'] : ['default-password.verify', 'default-password.send'];

        if ($request->routeIs(...$allowed)) {
            return $next($request);
        }

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            abort(403);
        }

        return redirect()->route($allowed[0]);
    }
}
