<?php

namespace App\Http\Middleware;

use App\Exceptions\JobPost\AgencyUnavailableException;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAgencyCanMakeChanges
{
    /**
     * Staff of a suspended or archived agency can look at the dashboard but not change anything.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $request->isMethodSafe() && $user?->agency_id !== null
            && ($user->agency === null || $user->agency->trashed() || $user->agency->suspended_at !== null)) {
            throw new AgencyUnavailableException;
        }

        return $next($request);
    }
}
