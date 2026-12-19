<?php

namespace App\Http\Controllers\Settings;

use App\Enums\Permission;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\Toast;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** Settings › Emails, for applicants: the one email they can turn off. */
class EmailSettingsController extends Controller
{
    public function edit(Request $request): Response
    {
        $this->ensureApplicant($request->user());

        return Inertia::render('settings/emails', [
            'jobsForYou' => (bool) $request->user()->jobs_for_you_email,
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $this->ensureApplicant($request->user());
        $validated = $request->validate(['jobs_for_you' => ['required', 'boolean']]);

        $request->user()->forceFill(['jobs_for_you_email' => $validated['jobs_for_you']])->save();

        return to_route('settings.emails');
    }

    /** Applicants see public agency pages but have no dashboard; staff and superadmins don't get this email. */
    private function ensureApplicant(User $user): void
    {
        abort_unless($user->can(Permission::ViewAgencyProfile->value) && ! $user->can(Permission::AccessDashboard->value), 403);
    }

    /** The email's "Stop these emails" link: signed, so it works without signing in. */
    public function stop(int $user): RedirectResponse
    {
        User::query()->whereKey($user)->update(['jobs_for_you_email' => false]);

        Toast::success(__('Jobs for you emails stopped. Turn them back on in Settings › Emails.'));

        return to_route('jobs.index');
    }
}
