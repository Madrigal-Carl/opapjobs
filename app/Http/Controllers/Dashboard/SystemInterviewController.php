<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\Application\ListInterviewsAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dashboard\InterviewIndexRequest;
use App\Http\Resources\SystemInterviewRowResource;
use Inertia\Inertia;
use Inertia\Response;

/** The superadmin console's Schedule screen: the staff list across every Agency. */
class SystemInterviewController extends Controller
{
    public function index(InterviewIndexRequest $request, ListInterviewsAction $list): Response
    {
        $filters = $request->filters();
        $user = $request->user();

        return Inertia::render('dashboard/system/schedule', [
            'interviews' => function () use ($user, $filters, $request, $list): array {
                $results = $list->execute($user, $filters)['interviews'];
                assert($results !== null);

                return [
                    'data' => SystemInterviewRowResource::collection($results->getCollection())->resolve($request),
                    'meta' => [
                        'current_page' => $results->currentPage(), 'last_page' => $results->lastPage(),
                        'per_page' => $results->perPage(), 'total' => $results->total(),
                        'from' => $results->firstItem(), 'to' => $results->lastItem(),
                    ],
                ];
            },
            'filters' => $filters->toArray(),
            'kpis' => Inertia::defer(fn (): ?array => $list->execute($user, $filters, includeInterviews: false, includeKpis: true)['kpis']),
        ]);
    }
}
