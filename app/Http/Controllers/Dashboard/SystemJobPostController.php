<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\JobPost\ListSystemJobPostsAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dashboard\SystemJobPostIndexRequest;
use App\Http\Resources\SystemJobPostRowResource;
use Inertia\Inertia;
use Inertia\Response;

/** The superadmin console's Job posts screens. */
class SystemJobPostController extends Controller
{
    public function index(SystemJobPostIndexRequest $request, ListSystemJobPostsAction $list): Response
    {
        $filters = $request->filters();
        $posts = $list->execute($filters);

        return Inertia::render('dashboard/system/job-posts/index', [
            'posts' => [
                'data' => SystemJobPostRowResource::collection($posts->getCollection())->resolve($request),
                'meta' => [
                    'current_page' => $posts->currentPage(), 'last_page' => $posts->lastPage(),
                    'per_page' => $posts->perPage(), 'total' => $posts->total(),
                    'from' => $posts->firstItem(), 'to' => $posts->lastItem(),
                ],
            ],
            'filters' => $filters->toArray(),
            'agencies' => $list->agencyOptions(),
            'kpis' => Inertia::defer(fn (): array => $list->kpis()),
        ]);
    }
}
