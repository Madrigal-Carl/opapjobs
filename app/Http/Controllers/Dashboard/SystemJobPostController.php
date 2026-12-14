<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\JobPost\ChangeSystemJobPostStatusAction;
use App\Actions\JobPost\ListSystemJobPostsAction;
use App\Actions\JobPost\SaveSystemJobPostAction;
use App\Actions\JobPost\ShowSystemJobPostAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dashboard\ChangeSystemJobPostStatusRequest;
use App\Http\Requests\Dashboard\StoreSystemJobPostRequest;
use App\Http\Requests\Dashboard\SystemJobPostDuplicateRequest;
use App\Http\Requests\Dashboard\SystemJobPostIndexRequest;
use App\Http\Requests\Dashboard\UpdateJobPostRequest;
use App\Http\Resources\SystemJobPostRowResource;
use App\Support\Toast;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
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

    public function create(ShowSystemJobPostAction $action): Response
    {
        return Inertia::render('dashboard/system/job-posts/create', $action->createForm());
    }

    public function store(StoreSystemJobPostRequest $request, SaveSystemJobPostAction $action): RedirectResponse
    {
        $post = $action->create($request->user(), (int) $request->validated('agency_id'), $request->toDto());
        Toast::success(__('Job post published.'));

        return to_route('dashboard.system.job-posts.show', $post->id);
    }

    public function duplicates(SystemJobPostDuplicateRequest $request, ShowSystemJobPostAction $action): JsonResponse
    {
        return response()->json(['duplicates' => $action->duplicates($request->user(), $request->agencyId(), $request->toDto())]);
    }

    public function show(int $jobPost, ShowSystemJobPostAction $action): Response
    {
        return Inertia::render('dashboard/system/job-posts/show', ['post' => $action->execute($jobPost)]);
    }

    /** Edit reuses the Add job post page, filled in with the saved post. */
    public function edit(int $jobPost, ShowSystemJobPostAction $action): Response
    {
        return Inertia::render('dashboard/system/job-posts/create', $action->editForm($jobPost));
    }

    public function update(UpdateJobPostRequest $request, int $jobPost, SaveSystemJobPostAction $action): RedirectResponse
    {
        $action->update($request->user(), $jobPost, $request->toDto());
        Toast::success(__('Job post updated.'));

        return to_route('dashboard.system.job-posts.show', $jobPost);
    }

    public function status(ChangeSystemJobPostStatusRequest $request, int $jobPost, ChangeSystemJobPostStatusAction $action): RedirectResponse
    {
        $change = (string) $request->validated('action');
        $action->execute($request->user(), $jobPost, $change, $request->validated('closing_date'), $request->ip() ?? '0.0.0.0');
        Toast::success(match ($change) {
            'close' => __('Job post closed.'), 'reopen' => __('Job post reopened.'),
            'archive' => __('Job post archived.'), default => __('Job post restored.'),
        });

        return back();
    }
}
