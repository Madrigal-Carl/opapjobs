<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\Agency\ChangeAgencyStatusAction;
use App\Actions\Agency\ListSystemAgenciesAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dashboard\BulkArchiveAgenciesRequest;
use App\Http\Requests\Dashboard\SystemAgencyIndexRequest;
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
