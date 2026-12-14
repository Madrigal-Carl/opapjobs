<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\Review\ListSystemReviewsAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dashboard\SystemReviewIndexRequest;
use App\Http\Resources\SystemReviewRowResource;
use Inertia\Inertia;
use Inertia\Response;

class SystemReviewController extends Controller
{
    public function index(SystemReviewIndexRequest $request, ListSystemReviewsAction $list): Response
    {
        $filters = $request->filters();
        $reviews = $list->execute($filters);

        return Inertia::render('dashboard/system/reviews', [
            'reviews' => [
                'data' => SystemReviewRowResource::collection($reviews->getCollection())->resolve($request),
                'meta' => [
                    'current_page' => $reviews->currentPage(), 'last_page' => $reviews->lastPage(),
                    'per_page' => $reviews->perPage(), 'total' => $reviews->total(),
                    'from' => $reviews->firstItem(), 'to' => $reviews->lastItem(),
                ],
            ],
            'filters' => $filters->toArray(),
            'agencies' => $list->agencyOptions(),
            'kpis' => Inertia::defer(fn (): array => $list->kpis()),
        ]);
    }
}
