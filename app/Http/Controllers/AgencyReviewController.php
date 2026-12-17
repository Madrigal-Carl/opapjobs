<?php

namespace App\Http\Controllers;

use App\Actions\Site\SaveAgencyReviewAction;
use App\Http\Requests\Site\SaveAgencyReviewRequest;
use App\Support\Toast;
use Illuminate\Http\RedirectResponse;

/** The applicant's one review of an agency, written or changed from the agency's page. */
class AgencyReviewController extends Controller
{
    public function update(SaveAgencyReviewRequest $request, string $slug, SaveAgencyReviewAction $action): RedirectResponse
    {
        $action->execute($request->user(), $slug, $request->integer('rating'), $request->validated('comment'));

        Toast::success(__('Your review is saved.'));

        return back();
    }
}
