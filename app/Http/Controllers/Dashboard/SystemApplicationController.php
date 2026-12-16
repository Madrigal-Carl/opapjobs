<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\Application\ListApplicationsAction;
use App\Enums\Permission;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dashboard\ApplicationIndexRequest;
use App\Http\Resources\SystemApplicationRowResource;
use Inertia\Inertia;
use Inertia\Response;

/** The superadmin console's Applications screen: the staff list across every Agency. */
class SystemApplicationController extends Controller
{
    public function index(ApplicationIndexRequest $request, ListApplicationsAction $list): Response
    {
        $filters = $request->filters();
        $user = $request->user();

        return Inertia::render('dashboard/system/applications', [
            'applications' => function () use ($user, $filters, $request, $list): array {
                $results = $list->execute($user, $filters)['applications'];
                assert($results !== null);

                return [
                    'data' => SystemApplicationRowResource::collection($results->getCollection())->resolve($request),
                    'meta' => [
                        'current_page' => $results->currentPage(), 'last_page' => $results->lastPage(),
                        'per_page' => $results->perPage(), 'total' => $results->total(),
                        'from' => $results->firstItem(), 'to' => $results->lastItem(),
                    ],
                ];
            },
            'filters' => $filters->toArray(),
            'kpis' => Inertia::defer(fn (): ?array => $list->execute($user, $filters, includeApplications: false, includeKpis: true)['kpis']),
            'canManageApplications' => $user->can(Permission::ManageApplications->value),
        ]);
    }
}
