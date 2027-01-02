<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\Agency\ChangeAgencyStatusAction;
use App\Actions\Agency\CreateSystemAgencyAction;
use App\Actions\Agency\ListAgencyWatchlistAction;
use App\Actions\Agency\ListSystemAgenciesAction;
use App\Actions\Agency\ManageAgencyAction;
use App\Actions\Agency\ShowSystemAgencyAction;
use App\Actions\Agency\UpdateSystemAgencyAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dashboard\BulkArchiveAgenciesRequest;
use App\Http\Requests\Dashboard\ChangeAgencyAdminRequest;
use App\Http\Requests\Dashboard\StoreSystemAgencyRequest;
use App\Http\Requests\Dashboard\SystemAgencyIndexRequest;
use App\Http\Requests\Dashboard\UpdateSystemAgencyRequest;
use App\Http\Resources\SystemAgencyRowResource;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** The superadmin console's Agencies screens. */
class SystemAgencyController extends Controller
{
    public function index(SystemAgencyIndexRequest $request, ListSystemAgenciesAction $list): Response
    {
        $filters = $request->filters();
        $agencies = $list->execute($filters);

        return Inertia::render('dashboard/system/agencies/index', [
            'agencies' => [
                'data' => SystemAgencyRowResource::collection($agencies->getCollection())->resolve($request),
                'meta' => [
                    'current_page' => $agencies->currentPage(), 'last_page' => $agencies->lastPage(),
                    'per_page' => $agencies->perPage(), 'total' => $agencies->total(),
                    'from' => $agencies->firstItem(), 'to' => $agencies->lastItem(),
                ],
            ],
            'filters' => $filters->toArray(),
            'kpis' => Inertia::defer(fn (): array => $list->kpis()),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('dashboard/system/agencies/create');
    }

    public function store(StoreSystemAgencyRequest $request, CreateSystemAgencyAction $action): RedirectResponse
    {
        $agency = $action->execute(
            $request->user(),
            $request->agencyAttributes(),
            (string) $request->validated('admin_name'),
            (string) $request->validated('admin_email'),
            $request->boolean('licence_verified'),
            $request->boolean('active_on_create', true),
            $request->logo(),
            $request->ip(),
        );

        return to_route('dashboard.system.agencies.show', $agency->id);
    }

    public function watchlist(ListAgencyWatchlistAction $action): Response
    {
        return Inertia::render('dashboard/system/watchlist', ['agencies' => $action->execute()]);
    }

    public function show(int $agency, ShowSystemAgencyAction $action): Response
    {
        return Inertia::render('dashboard/system/agencies/show', $action->execute($agency));
    }

    /** Edit reuses the Add agency steps, filled in with the saved record. */
    public function edit(int $agency, ShowSystemAgencyAction $action): Response
    {
        $details = $action->execute($agency);

        return Inertia::render('dashboard/system/agencies/create', [
            'agency' => $details['agency'],
            'seatsUsed' => $details['seatsUsed'],
            'pathwayLocked' => $details['pathwayLocked'],
        ]);
    }

    public function update(UpdateSystemAgencyRequest $request, int $agency, UpdateSystemAgencyAction $action): RedirectResponse
    {
        $action->execute($request->user(), $agency, $request->agencyAttributes(), $request->logo(), $request->ip());

        return to_route('dashboard.system.agencies.show', $agency);
    }

    public function verify(Request $request, int $agency, ManageAgencyAction $action): RedirectResponse
    {
        $action->verify($request->user(), $agency, $request->ip());

        return back();
    }

    public function unverify(Request $request, int $agency, ManageAgencyAction $action): RedirectResponse
    {
        $action->unverify($request->user(), $agency, $request->ip());

        return back();
    }

    public function changeAdmin(ChangeAgencyAdminRequest $request, int $agency, ManageAgencyAction $action): RedirectResponse
    {
        $action->changeAdmin($request->user(), $agency, $request->integer('user_id'), $request->ip());

        return back();
    }

    public function suspend(Request $request, int $agency, ChangeAgencyStatusAction $action): RedirectResponse
    {
        return $this->changeStatus($request, $agency, 'suspend', $action);
    }

    public function reactivate(Request $request, int $agency, ChangeAgencyStatusAction $action): RedirectResponse
    {
        return $this->changeStatus($request, $agency, 'reactivate', $action);
    }

    public function archive(Request $request, int $agency, ChangeAgencyStatusAction $action): RedirectResponse
    {
        return $this->changeStatus($request, $agency, 'archive', $action);
    }

    public function restore(Request $request, int $agency, ChangeAgencyStatusAction $action): RedirectResponse
    {
        return $this->changeStatus($request, $agency, 'restore', $action);
    }

    public function bulkArchive(BulkArchiveAgenciesRequest $request, ChangeAgencyStatusAction $action): RedirectResponse
    {
        $action->archiveMany($request->user(), $request->ids(), $request->ip());

        return back();
    }

    private function changeStatus(Request $request, int $agency, string $verb, ChangeAgencyStatusAction $action): RedirectResponse
    {
        $action->execute($request->user(), $agency, $verb, $request->ip());

        return back();
    }
}
