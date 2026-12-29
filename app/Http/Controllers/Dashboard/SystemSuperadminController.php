<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\Account\ChangeSuperadminStatusAction;
use App\Actions\Account\InviteSuperadminAction;
use App\Actions\Account\ListSuperadminsAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dashboard\ChangeSuperadminStatusRequest;
use App\Http\Requests\Dashboard\StoreSuperadminRequest;
use App\Http\Resources\SuperadminRowResource;
use App\Support\Toast;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** OPAP's own accounts. The routes ask for the password again, because these accounts can do everything. */
class SystemSuperadminController extends Controller
{
    public function index(Request $request, ListSuperadminsAction $list): Response
    {
        return Inertia::render('dashboard/system/superadmins', [
            'superadmins' => SuperadminRowResource::collection($list->execute())->resolve($request),
        ]);
    }

    public function store(StoreSuperadminRequest $request, InviteSuperadminAction $action): RedirectResponse
    {
        $action->execute($request->user(), $request->validated('name'), $request->validated('email'), $request->ip() ?? '0.0.0.0');
        Toast::success(__('Superadmin added. We emailed them a link to choose a password.'));

        return back();
    }

    public function status(ChangeSuperadminStatusRequest $request, int $superadmin, ChangeSuperadminStatusAction $action): RedirectResponse
    {
        $status = (string) $request->validated('status');
        $action->execute($request->user(), $superadmin, $status, $request->ip() ?? '0.0.0.0');
        Toast::success($status === 'suspended' ? __('Superadmin suspended.') : __('Superadmin can sign in again.'));

        return back();
    }
}
