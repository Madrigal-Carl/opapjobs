<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\Agency\AgencyProfileAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dashboard\UpdateAgencyProfileRequest;
use App\Support\Toast;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** The agency admin edits their own agency's public profile. Changes go live at once. */
class AgencyProfileController extends Controller
{
    public function show(Request $request, AgencyProfileAction $action): Response
    {
        return Inertia::render('dashboard/agency-profile', $action->show($request->user()));
    }

    public function update(UpdateAgencyProfileRequest $request, AgencyProfileAction $action): RedirectResponse
    {
        $action->update($request->user(), $request->profileAttributes(), $request->logo(), $request->removeLogo(), $request->ip());

        Toast::success(__('Agency profile saved. It shows on your public page now.'));

        return to_route('dashboard.agency-profile');
    }
}
