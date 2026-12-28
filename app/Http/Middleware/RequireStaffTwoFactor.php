<?php

namespace App\Http\Middleware;

use App\Enums\Permission;
use App\Support\Toast;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Superadmins and agency admins set up two-factor sign-in before they can use the dashboard. */
class RequireStaffTwoFactor
{
    /** @param  Closure(Request): (Response)  $next */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! config('auth.require_staff_two_factor') || $user === null
            || ! $user->can(Permission::ViewPlatformOverview->value) || $user->hasEnabledTwoFactorAuthentication()) {
            return $next($request);
        }

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            abort(403, __('Turn on two-factor sign-in first.'));
        }

        Toast::warning(__('Turn on two-factor sign-in to open the dashboard.'));

        return to_route('security.edit');
    }
}
