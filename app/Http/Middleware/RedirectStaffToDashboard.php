<?php

namespace App\Http\Middleware;

use App\Enums\Permission;
use App\Support\RoleHome;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RedirectStaffToDashboard
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        $slug = $request->routeIs('agencies.show') ? (string) $request->route('slug') : null;

        if ($user?->can(Permission::AccessDashboard->value) && ($slug === null || ! $user->canOpenAgencyPage($slug))) {
            return redirect()->to(RoleHome::pathFor($user));
        }

        return $next($request);
    }
}
