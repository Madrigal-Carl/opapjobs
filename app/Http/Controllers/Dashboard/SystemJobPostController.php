<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\JobPost\ChangeSystemJobPostStatusAction;
use App\Actions\JobPost\ListJobPostsAction;
use App\Actions\JobPost\SaveSystemJobPostAction;
use App\Actions\JobPost\ShowJobPostAction;
use App\Actions\JobPost\ShowSystemJobPostAction;
use App\Enums\Permission;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dashboard\ChangeSystemJobPostStatusRequest;
use App\Http\Requests\Dashboard\JobPostIndexRequest;
use App\Http\Requests\Dashboard\StoreSystemJobPostRequest;
use App\Http\Requests\Dashboard\SystemJobPostDuplicateRequest;
use App\Http\Requests\Dashboard\UpdateJobPostRequest;
use App\Http\Resources\SystemJobPostRowResource;
use App\Support\Toast;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** The superadmin console's Job posts screens: the staff pages across every Agency. */
class SystemJobPostController extends Controller
{
    public function index(JobPostIndexRequest $request, ListJobPostsAction $list): Response
    {
        $filters = $request->filters();
        $user = $request->user();

        return Inertia::render('dashboard/system/job-posts/index', [
            'jobPosts' => function () use ($user, $filters, $request, $list): array {
                $results = $list->execute($user, $filters)['posts'];
                assert($results !== null);

                return [
                    'data' => SystemJobPostRowResource::collection($results->getCollection())->resolve($request),
                    'meta' => [
                        'current_page' => $results->currentPage(), 'last_page' => $results->lastPage(),
                        'per_page' => $results->perPage(), 'total' => $results->total(),
                        'from' => $results->firstItem(), 'to' => $results->lastItem(),
                    ],
                ];
            },
            'filters' => $filters->toArray(),
            'kpis' => Inertia::defer(fn (): ?array => $list->execute($user, $filters, includePosts: false, includeKpis: true)['kpis']),
            'canManageJobs' => $user->can(Permission::ManageJob->value),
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

    public function show(Request $request, int $jobPost, ShowJobPostAction $action, ShowSystemJobPostAction $previewAction): Response
    {
        return Inertia::render('dashboard/system/job-posts/show', [
            ...$action->execute($request->user(), $jobPost),
            'canManage' => $request->user()->can(Permission::ManageJob->value),
            // The Edit form's data, sent only when Preview is opened.
            'preview' => Inertia::optional(fn () => $previewAction->editForm($jobPost)),
        ]);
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
