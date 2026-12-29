<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\Notice\ChangeSiteNoticeAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dashboard\SaveSiteNoticeRequest;
use App\Support\Toast;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/** The maintenance notice, set on the System health page and shared with every page. */
class SystemNoticeController extends Controller
{
    public function update(SaveSiteNoticeRequest $request, ChangeSiteNoticeAction $action): RedirectResponse
    {
        $action->show($request->user(), $request->validated('message'), $request->until(), $request->ip());
        Toast::success(__('Everyone sees the notice now.'));

        return back();
    }

    public function destroy(Request $request, ChangeSiteNoticeAction $action): RedirectResponse
    {
        $action->remove($request->user(), $request->ip());
        Toast::success(__('Notice removed.'));

        return back();
    }
}
